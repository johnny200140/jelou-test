const pool = require('../config/db');

const createCustomer = async (req, res) => {
    const { name, email, phone } = req.body;
    const connection = await pool.getConnection();    
    try {
        const [result] = await connection.execute(
            'INSERT INTO customers (name, email, phone) VALUES (?, ?, ?)',
            [name, email, phone]
        );
        connection.commit();        
        res.status(201).json({ id: result.insertId, name, email });
    } catch (error) {
        connection.rollback
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ error: 'El email ya existe' });
        }
        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }
};

const updateCustomer = async (req, res) => {
    const { id } = req.params;
    const { name, email, phone } = req.body;
    const connection = await pool.getConnection();    
    try {
        await connection.beginTransaction();
        const [result] = await connection.execute(
            'UPDATE customers SET name = ?, email = ?, phone = ? WHERE id = ?',
            [name, email, phone, id]
        );
        connection.commit();        
        if (result.affectedRows === 0) return res.status(404).json({ error: 'Cliente no encontrado' });
        res.json({ id, name, email });
    } catch (error) {
        connection.rollback();
        if (error.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'El email ya está registrado por otro cliente' });
        }

        res.status(500).json({ error: error.message });
    } finally {
        connection.release();
    }       
};

const getCustomerById = async (req, res) => {
    const { id } = req.params;
    try {
        const [rows] = await pool.execute('SELECT * FROM customers WHERE id = ?', [id]);
        if (rows.length === 0) return res.status(404).json({ error: 'Cliente no encontrado' });
        res.json(rows[0]);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

const listCustomers = async (req, res) => {
    const limit = parseInt(req.query.limit) || 10;
    const page = parseInt(req.query.page) || 1;
    const search = req.query.search || '';
    const offset = (page - 1) * limit;
    
    
    let query = 'SELECT * FROM customers WHERE deleted_at IS NULL';
    const params = [];

    if (search) {
        query += ' AND (name LIKE ? OR email LIKE ?)';
        params.push(`%${search}%`, `%${search}%`);
    }

    query += ' LIMIT ? OFFSET ?';
    params.push(limit, offset);

    try {
        const [rows] = await pool.query(query, params);

        const [totalRows] = await pool.execute(
            'SELECT COUNT(*) as count FROM customers WHERE deleted_at IS NULL' + 
            (search ? ' AND (name LIKE ? OR email LIKE ?)' : ''),
            search ? [`%${search}%`, `%${search}%`] : []
        );

        res.json({ 
            success: true,
            data: rows, 
            meta: { 
                total: totalRows[0].count,
                page,
                limit,
                totalPages: Math.ceil(totalRows[0].count / limit)
            } 
        });
    } catch (error) {
        res.status(500).json({ error: error.message});
    }
};

const deleteCustomer = async (req, res) => {
    const { id } = req.params;
    const connection = await pool.getConnection();    
    try {
        connection.beginTransaction();
        const [result] = await connection.execute('UPDATE customers SET deleted_at = NOW() WHERE id = ?', [id]);
        connection.commit();        
        res.json({ affectedRows: result.affectedRows });
    } catch (error) {
        connection.rollback();
        res.status(500).json({ error: error.message });
    }  finally {
        connection.release();
    }
};

module.exports = { createCustomer, updateCustomer, getCustomerById, listCustomers, deleteCustomer };