import pool from '../../../lib/db';
import { verifyToken } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ message: 'Unauthorized' });
  }
  const decoded = await verifyToken(token);
  if (!decoded || decoded.role !== 'Admin') {
    return res.status(403).json({ message: 'Forbidden' });
  }

  try {
    const { search = '', city = '', role = '' } = req.query;
    let query = `
      SELECT id, first_name, last_name, username, vu_id, vu_email, mobile_number, role, city, 
             profile_picture, is_verified, is_approved, created_at, updated_at, 
             activation_token, reset_token, reset_token_expiry 
      FROM users
      WHERE 1=1
    `;
    const params = [];

    if (search) {
      query += ` AND (username LIKE ? OR vu_email LIKE ? OR first_name LIKE ? OR last_name LIKE ?)`;
      const searchTerm = `%${search}%`;
      params.push(searchTerm, searchTerm, searchTerm, searchTerm);
    }
    if (city) {
      query += ` AND city = ?`;
      params.push(city);
    }
    if (role) {
      query += ` AND role = ?`;
      params.push(role);
    }

    const [users] = await pool.query(query, params);
    return res.status(200).json(users);
  } catch (error) {
    console.error('Fetch users error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
}