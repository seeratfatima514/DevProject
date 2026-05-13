import pool from '../../../lib/db';
import { verifyToken } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', ['DELETE']);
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
    const { userId } = req.body;
    if (!userId || isNaN(userId)) {
      return res.status(400).json({ message: 'Valid User ID is required' });
    }

    const [user] = await pool.query('SELECT username FROM users WHERE id = ?', [parseInt(userId)]);
    if (!user.length) {
      return res.status(404).json({ message: 'User not found' });
    }

    await pool.query('DELETE FROM users WHERE id = ?', [parseInt(userId)]);

    await pool.query(
      `INSERT INTO admin_logs (admin_user_id, action, target_table, target_id, details) VALUES (?, ?, ?, ?, ?)`,
      [
        decoded.userId,
        'Delete user',
        'users',
        parseInt(userId),
        JSON.stringify({ username: user[0].username }),
      ]
    );

    return res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error);
    return res.status(500).json({ message: 'Server error', error: error.message });
  }
}