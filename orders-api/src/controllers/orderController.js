const pool = require('../config/db');
const axios = require('axios');

const createOrder = async (req, res) => {
    const { customer_id, items } = req.body;
    const idempotencyKey = req.headers['x-idempotency-key'];
    
    const connection = await pool.getConnection();

    try {
        if (idempotencyKey) {
            const [existing] = await connection.execute(
                'SELECT response_body FROM idempotency_keys WHERE `key` = ?',
                [idempotencyKey]
            );
            
            if (existing.length > 0) {
                let savedResponse;
                
                if (typeof existing[0].response_body === 'string') {
                    try {
                        savedResponse = JSON.parse(existing[0].response_body);
                    } catch (e) {
                        console.error("Error parseando JSON de la DB:", existing[0].response_body);
                        savedResponse = existing[0].response_body; 
                    }
                } else {
                    savedResponse = existing[0].response_body;
                }
                
                const [currentOrder] = await connection.execute(
                    'SELECT status FROM orders WHERE id = ?',
                    [savedResponse.order_id]
                );
                
                connection.release();
                return res.status(201).json({
                    ...savedResponse,
                    status: currentOrder[0]?.status || savedResponse.status
                });
            }
        }

        await connection.beginTransaction();

        try {
            await axios.get(`${process.env.CUSTOMERS_API_URL}/internal/customers/${customer_id}`, {
                headers: { Authorization: `Bearer ${process.env.SERVICE_TOKEN}` }
            });
        } catch (err) {
            await connection.rollback();
            return res.status(404).json({ error: 'Cliente no encontrado' });
        }

        let totalCents = 0;
        const processedItems = [];

        for (const item of items) {
            const [products] = await connection.execute(
                'SELECT price_cents, stock FROM products WHERE id = ? FOR UPDATE',
                [item.product_id]
            );

            const product = products[0];
            if (!product || product.stock < item.qty) {
                throw new Error(`Stock insuficiente para producto ID: ${item.product_id}`);
            }

            const subtotal = product.price_cents * item.qty;
            totalCents += subtotal;
            processedItems.push({ ...item, price: product.price_cents, subtotal });
        }

        const [orderResult] = await connection.execute(
            'INSERT INTO orders (customer_id, total_cents, status) VALUES (?, ?, "CREATED")',
            [customer_id, totalCents]
        );
        const orderId = orderResult.insertId;

        for (const item of processedItems) {
            await connection.execute(
                'INSERT INTO order_items (order_id, product_id, qty, unit_price_cents, subtotal_cents) VALUES (?, ?, ?, ?, ?)',
                [orderId, item.product_id, item.qty, item.price, item.subtotal]
            );
            await connection.execute(
                'UPDATE products SET stock = stock - ? WHERE id = ?',
                [item.qty, item.product_id]
            );
        }

        const responseData = { 
            order_id: orderId, 
            total_cents: totalCents, 
            status: 'CREATED', 
            items: processedItems.map(item => ({
                product_id: item.product_id,
                quantity: item.qty,
                unit_price_cents: item.price,
                subtotal_cents: item.qty * item.price
            })) 
        };
        if (idempotencyKey) {
            await connection.execute(
                'INSERT INTO idempotency_keys (`key`, response_body) VALUES (?, ?)', 
                [idempotencyKey, JSON.stringify(responseData)] 
            );
        }

        await connection.commit();
        res.status(201).json(responseData);

    } catch (error) {
        await connection.rollback();
        res.status(400).json({ error: error.message });
    } finally {
        connection.release();
    }
};

const confirmOrder = async (req, res) => {
    const { id } = req.params;
    const idempotencyKey = req.headers['x-idempotency-key'];

    if (!idempotencyKey) return res.status(400).json({ error: 'Falta X-Idempotency-Key' });

    const connection = await pool.getConnection();

    try {
        const [existing] = await connection.execute(
            'SELECT response_body FROM idempotency_keys WHERE `key` = ?', 
            [idempotencyKey]
        );
        
        if (existing.length > 0) {
            connection.release();
            return res.status(200).json(existing[0].response_body);
        }

        await connection.beginTransaction();

        const [orders] = await connection.execute(
            'SELECT status FROM orders WHERE id = ? FOR UPDATE', 
            [id]
        );

        if (orders.length === 0) {
            throw new Error('Orden no encontrada');
        }

        if (orders[0].status === 'CONFIRMED') {
            await connection.rollback();
            return res.json({ message: 'Orden ya estaba confirmada', order_id: id });
        }

        await connection.execute('UPDATE orders SET status = "CONFIRMED" WHERE id = ?', [id]);
        
        const responseData = { message: 'Orden confirmada', order_id: id, status: 'CONFIRMED' };

        await connection.execute(
            'INSERT INTO idempotency_keys (`key`, response_body) VALUES (?, ?)', 
            [idempotencyKey, JSON.stringify(responseData)]
        );

        await connection.commit();
        res.json(responseData);

    } catch (error) {
        await connection.rollback();
        const status = error.message === 'Orden no encontrada' ? 404 : 500;
        res.status(status).json({ error: error.message });
    } finally {
        connection.release();
    }
};

const cancelOrder = async (req, res) => {
    const { id } = req.params;
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [orders] = await connection.execute(
            'SELECT * FROM orders WHERE id = ? FOR UPDATE',
            [id]
        );

        const order = orders[0];

        if (!order) {
            await connection.rollback();
            return res.status(404).json({ error: 'Orden no encontrada' });
        }

        if (order.status === 'CANCELED') {
            await connection.rollback();
            return res.status(400).json({ error: 'La orden ya se encuentra cancelada' });
        }

        if (order.status === 'CONFIRMED') {
            const createdAt = new Date(order.created_at);
            const now = new Date();
            const diffInMinutes = (now - createdAt) / (1000 * 60);

            if (diffInMinutes > 10) {
                await connection.rollback();
                return res.status(400).json({ 
                    error: 'No se puede cancelar una orden confirmada después de 10 minutos' 
                });
            }
        }

        const [items] = await connection.execute(
            'SELECT product_id, qty FROM order_items WHERE order_id = ?',
            [id]
        );

        for (const item of items) {
            await connection.execute(
                'UPDATE products SET stock = stock + ? WHERE id = ?',
                [item.qty, item.product_id]
            );
        }

        await connection.execute(
            'UPDATE orders SET status = "CANCELED" WHERE id = ?',
            [id]
        );

        await connection.commit();
        res.json({ success: true, message: 'Orden cancelada exitosamente y stock restaurado' });

    } catch (error) {
        await connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

const listOrders = async (req, res) => {
    const { status, from, to, limit = 10, page = 1 } = req.query;
    const offset = (page - 1) * limit;

    let query = 'SELECT * FROM orders WHERE 1=1';
    const params = [];

    if (status) {
        query += ' AND status = ?';
        params.push(status);
    }

    if (from) {
        query += ' AND created_at >= ?';
        params.push(from);
    }

    if (to) {
        query += ' AND created_at <= ?';
        params.push(to);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(parseInt(limit), parseInt(offset));

    try {
        const [rows] = await pool.query(query, params);
        res.json({
            success: true,
            data: rows,
            meta: { page, limit }
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const getOrderById = async (req, res) => {
    const { id } = req.params;
    try {
        const [order] = await pool.execute('SELECT * FROM orders WHERE id = ?', [id]);
        
        if (order.length === 0) return res.status(404).json({ error: 'Orden no encontrada' });

        const [items] = await pool.execute(
            `SELECT oi.*, p.name 
             FROM order_items oi 
             JOIN products p ON oi.product_id = p.id 
             WHERE oi.order_id = ?`, 
            [id]
        );

        res.json({
            ...order[0],
            items: items
        });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = { createOrder, confirmOrder, cancelOrder, listOrders, getOrderById };