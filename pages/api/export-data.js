import pool from '../../lib/db';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;
  console.log('Authorization header:', authHeader);

  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  if (!token) {
    console.error('No token provided');
    return res.status(401).json({ message: 'Unauthorized' });
  }

  try {
    console.log('JWT_SECRET:', process.env.JWT_SECRET ? 'Set' : 'Not set');
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    console.log('Token decoded:', decoded);
    const isAdmin = decoded.role === 'Admin';
    const { search, city, role } = req.body;

    let query = 'SELECT first_name, last_name, vu_email, city, role, is_verified FROM users WHERE 1=1';
    const params = [];

    if (!isAdmin) {
      query += ' AND id = ?';
      params.push(decoded.id);
    } else {
      if (search) {
        const searchTerm = `%${search.trim().replace(/\s+/g, '%')}%`;
        query += ' AND (vu_email LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR CONCAT(first_name, " ", last_name) LIKE ?)';
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }
      if (city) {
        query += ' AND city = ?';
        params.push(city);
      }
      if (role) {
        query += ' AND role = ?';
        params.push(role);
      }
    }

    console.log('Executing query:', query, 'with params:', params);
    const [rows] = await pool.execute(query, params);
    console.log('Query result:', rows);

    if (rows.length === 0) {
      console.warn('No users found');
      return res.status(404).json({ message: 'No users found' });
    }

    res.status(200).json(rows);
  } catch (error) {
    console.error('Export data error:', error.message, error.stack);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
}