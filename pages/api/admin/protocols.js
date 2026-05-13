import { query, getConnection } from '../../../lib/db';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
dotenv.config();

export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Unauthorized: Missing token' });
  }
  const token = authHeader.split('Bearer ')[1];
  let decoded;
  try {
    jwt.verify(token, process.env.JWT_SECRET);
    decoded = jwt.decode(token);
  } catch (err) {
    console.error('JWT error:', err);
    return res.status(401).json({ message: 'Invalid token' });
  }

  if (req.method === 'GET') {
    const { search = '', filterType = '' } = req.query;
    try {
      let sql = `
        SELECT p.id, p.title, p.content, p.sample_type, c.name AS experiment_type
        FROM protocols p
        LEFT JOIN protocol_categories c ON p.category_id = c.id
        WHERE p.is_published = 1
      `;
      const params = [];
      if (search) {
        sql += ` AND p.title LIKE ?`;
        params.push(`%${search}%`);
      }
      if (filterType) {
        sql += ` AND c.name = ?`;
        params.push(filterType);
      }
      const rows = await query(sql, params);
      res.status(200).json(rows);
    } catch (err) {
      console.error('GET error:', err);
      res.status(500).json({ message: 'Failed to fetch: ' + err.message });
    }

  } else if (req.method === 'POST') {
    const { title, experiment_type, sample_type, content } = req.body;
    if (!title || !experiment_type || !sample_type || !content) {
      return res.status(400).json({ message: 'Missing fields' });
    }
    const adminId = decoded?.userId || 1;
    let connection;
    try {
      connection = await getConnection();
      await connection.beginTransaction();

      let categoryId;
      const [catRows] = await connection.query('SELECT id FROM protocol_categories WHERE name = ?', [experiment_type]);
      if (catRows.length === 0) {
        const [insert] = await connection.query('INSERT INTO protocol_categories (name) VALUES (?)', [experiment_type]);
        categoryId = insert.insertId;
      } else {
        categoryId = catRows[0].id;
      }

      await connection.query(
        `INSERT INTO protocols (category_id, title, content, sample_type, version, created_by, is_published) 
         VALUES (?, ?, ?, ?, '1.0', ?, 1)`,
        [categoryId, title, content, sample_type, adminId]
      );

      await connection.commit();
      res.status(201).json({ message: 'Protocol added' });
    } catch (err) {
      if (connection) await connection.rollback();
      console.error('POST error:', err);
      res.status(500).json({ message: 'Failed to add: ' + err.message });
    } finally {
      if (connection) connection.release();
    }

  } else if (req.method === 'PATCH') {
    const { id, title, experiment_type, sample_type, content } = req.body;
    if (!id || !title || !experiment_type || !sample_type || !content) {
      return res.status(400).json({ message: 'Missing fields' });
    }

    let connection;
    try {
      connection = await getConnection();
      await connection.beginTransaction();

      const [catRows] = await connection.query(
        'SELECT id FROM protocol_categories WHERE name = ?', [experiment_type]
      );
      let categoryId = catRows[0]?.id;
      if (!categoryId) {
        const [insert] = await connection.query(
          'INSERT INTO protocol_categories (name) VALUES (?)', [experiment_type]
        );
        categoryId = insert.insertId;
      }

      await connection.query(
        `UPDATE protocols 
         SET category_id = ?, title = ?, content = ?, sample_type = ?
         WHERE id = ?`,
        [categoryId, title, content, sample_type, id]
      );

      await connection.commit();
      res.status(200).json({ message: 'Protocol updated' });
    } catch (err) {
      if (connection) await connection.rollback();
      console.error('PATCH error:', err);
      res.status(500).json({ message: 'Update failed: ' + err.message });
    } finally {
      if (connection) connection.release();
    }

  } else if (req.method === 'DELETE') {
    const { id } = req.query;
    if (!id) {
      return res.status(400).json({ message: 'ID required' });
    }

    let connection;
    try {
      connection = await getConnection();
      await connection.beginTransaction();

      await connection.query('DELETE FROM protocols WHERE id = ?', [id]);

      await connection.commit();
      res.status(200).json({ message: 'Protocol deleted' });
    } catch (err) {
      if (connection) await connection.rollback();
      console.error('DELETE error:', err);
      res.status(500).json({ message: 'Delete failed: ' + err.message });
    } finally {
      if (connection) connection.release();
    }

  } else {
    res.status(405).json({ message: 'Method not allowed' });
  }
}