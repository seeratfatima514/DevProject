import pool from '../../../lib/db';
import { adminOnly } from '../../../lib/adminMiddleware';

export default async function handler(req, res) {
  const admin = adminOnly(req, res);
  if (!admin) return;

  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed' });

  try {
    const [rows] = await pool.execute('SELECT DISTINCT city FROM users');
    const cities = rows.map(row => row.city);
    res.status(200).json(cities);
  } catch (error) {
    console.error('Fetch cities error:', error.message, error.stack);
    res.status(500).json({ message: 'Server error', error: error.message });
  }
}