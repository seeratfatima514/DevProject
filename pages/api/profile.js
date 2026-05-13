import pool from '../../lib/db';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    console.error('No token provided');
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [rows] = await pool.execute(
      'SELECT id, first_name, last_name, username, vu_id, vu_email, mobile_number, role, city, profile_picture FROM users WHERE id = ? AND vu_id = ?',
      [decoded.userId, decoded.vu_id]
    );
    if (rows.length === 0) {
      console.error('User not found:', { userId: decoded.userId, vu_id: decoded.vu_id });
      return res.status(404).json({ message: 'User not found' });
    }

    console.log('Profile fetched:', { userId: decoded.userId, vu_id: decoded.vu_id });
    return res.status(200).json(rows[0]);
  } catch (error) {
    console.error('Profile error:', error.message);
    return res.status(401).json({ message: `Unauthorized: ${error.message}` });
  }
}  