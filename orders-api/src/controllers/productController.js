const pool = require('../config/db');
const axios = require('axios');

const createProduct = async (req, res) => {
    const { sku, name, price_cents, stock } = req.body;
    
    if (!sku || !name || price_cents === undefined) {
        return res.status(400).json({ error: 'SKU, nombre y precio son obligatorios' });
    }

    const connection = await pool.getConnection();

    try {
        connection.beginTransaction();
        const [result] = await connection.execute(
            'INSERT INTO products (sku, name, price_cents, stock) VALUES (?, ?, ?, ?)',
            [sku, name, price_cents, stock || 0]
        );
        connection.commit();

        res.status(201).json({
            success: true,
            data: { id: result.insertId, sku, name, price_cents, stock: stock || 0 }
        });
    } catch (error) {
        connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: `El SKU ${sku} ya existe` });
        }
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
}

const updateProduct = async (req, res) => {
    const { id } = req.params;
    const { price_cents, stock } = req.body;

    const updates = [];
    const params = [];

    if (price_cents !== undefined) {
        updates.push('price_cents = ?');
        params.push(price_cents);
    }
    if (stock !== undefined) {
        updates.push('stock = ?');
        params.push(stock);
    }

    if (updates.length === 0) {
        return res.status(400).json({ error: 'Nada que actualizar' });
    }

    params.push(id);
    const connection = await pool.getConnection();
    try {
        connection.beginTransaction();
        const [result] = await connection.execute(
            `UPDATE products SET ${updates.join(', ')} WHERE id = ?`,
            params
        );

        if (result.affectedRows === 0) return res.status(404).json({ error: 'Producto no encontrado' });
        
        res.json({ success: true, message: 'Producto actualizado' });
    } catch (error) {
        connection.rollback();
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
}


const listProducts = async (req, res) => {
    const limit = parseInt(req.query.limit) || 10;
        const cursor = parseInt(req.query.cursor) || 0;
        const search = req.query.search || '';
        
        let query = 'SELECT * FROM products WHERE id > ?';
        const params = [cursor];

        if (search) {
            query += ' AND (name LIKE ? OR sku LIKE ?)';
            params.push(`%${search}%`, `%${search}%`);
        }

        query += ' ORDER BY id ASC LIMIT ?';
        params.push(limit);

        try {
            const [rows] = await pool.query(query, params);
            const nextCursor = rows.length > 0 ? rows[rows.length - 1].id : null;

            res.json({ 
                data: rows, 
                meta: { nextCursor, limit } 
            });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
};

const getProductById = async (req, res) => {
        const { id } = req.params;

        try {
            const [rows] = await pool.execute('SELECT * FROM products WHERE id = ?', [id]);

            if (rows.length === 0) {
                return res.status(404).json({ error: 'Producto no encontrado' });
            }

            res.json({ success: true, data: rows[0] });
        } catch (error) {
            res.status(500).json({ error: error.message });
        }
    }

module.exports = { createProduct, updateProduct, listProducts, getProductById };