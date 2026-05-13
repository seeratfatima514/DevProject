import pool from '../../../lib/db';
import { adminOnly } from '../../../lib/adminMiddleware';

export default async function handler(req, res) {
  const admin = adminOnly(req, res);
  if (!admin) return;

  if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' });

  const { userId } = req.body;
  if (!userId) return res.status(400).json({ message: 'Missing userId' });

  let connection;
  try {
    connection = await pool.getConnection();

    const [rows] = await connection.execute('SELECT is_verified, vu_email FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) return res.status(404).json({ message: 'User not found' });

    if (!rows[0].is_verified) return res.status(400).json({ message: 'User must be verified first' });

    await connection.execute(
      `INSERT INTO admin_logs 
       (admin_user_id, action, target_table, target_id, details, created_at) 
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        admin.userId,           // from adminOnly middleware
        'approve_user',
        'users',
        userId,
        JSON.stringify({
          vu_email: rows[0].vu_email,
          message: `Admin approved user: ${rows[0].vu_email}`
        })
      ]
    );

    await connection.execute('UPDATE users SET is_approved = TRUE WHERE id = ?', [userId]);

    res.status(200).json({ message: 'User approved successfully' });
  } catch (error) {
    console.error('Approve error:', error);
    res.status(500).json({ message: 'Server error' });
  } finally {
    if (connection) connection.release();
  }
}