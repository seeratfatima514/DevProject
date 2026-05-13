import pool from '../../lib/db';
import jwt from 'jsonwebtoken';
import { logActivity } from '../../lib/activity';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'DELETE') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    console.error('No token provided');
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }

  let connection;
  try {
    connection = await pool.getConnection();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const userId = decoded.userId;

    const [userRows] = await connection.execute(
      'SELECT id FROM users WHERE id = ?',
      [userId]
    );

    if (userRows.length === 0) {
      console.error('User not found:', { userId });
      return res.status(404).json({ message: 'User not found' });
    }

    await logActivity(connection, userId, 'delete_account', 'User deleted their own account');

    await connection.execute('DELETE FROM users WHERE id = ?', [userId]);

    console.log('User account deleted (self):', { userId });
    return res.status(200).json({ message: 'Account deleted successfully' });
  } catch (error) {
    console.error('Delete account error:', error.message);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  } finally {
    if (connection) connection.release();
  }
}