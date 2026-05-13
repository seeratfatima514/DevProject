import pool from '../../lib/db';
import jwt from 'jsonwebtoken';
import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'DELETE') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { userId } = req.body;
  if (!userId) {
    console.error('Missing userId');
    return res.status(400).json({ message: 'User ID is required' });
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
    if (decoded.role !== 'Admin') {
      console.error('Unauthorized role for delete:', decoded.role);
      return res.status(403).json({ message: 'Only admins can delete users' });
    }

    const [userRows] = await connection.execute(
      'SELECT profile_picture, vu_email FROM users WHERE id = ?',
      [userId]
    );
    if (userRows.length === 0) {
      console.error('User not found for deletion:', userId);
      return res.status(404).json({ message: 'User not found' });
    }

    const user = userRows[0];

    if (user.profile_picture) {
      const imagePath = path.join(process.cwd(), 'public', user.profile_picture);
      try {
        await fs.unlink(imagePath);
        console.log('Deleted profile picture:', user.profile_picture);
      } catch (fsErr) {
        console.warn('Failed to delete profile picture:', fsErr.message);
      }
    }

    await connection.execute(
      `INSERT INTO admin_logs 
       (admin_user_id, action, target_table, target_id, details, created_at) 
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        decoded.userId,
        'delete_user',
        'users',
        userId,
        JSON.stringify({
          vu_email: user.vu_email,
          message: `Admin deleted user: ${user.vu_email} (ID: ${userId})`
        })
      ]
    );

    const [result] = await connection.execute(
      'DELETE FROM users WHERE id = ?',
      [userId]
    );

    if (result.affectedRows === 0) {
      console.error('Failed to delete user:', userId);
      return res.status(500).json({ message: 'Failed to delete user' });
    }

    console.log('User deleted successfully by admin:', userId);
    return res.status(200).json({ message: 'User deleted successfully' });
  } catch (error) {
    console.error('Delete user error:', error.message);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  } finally {
    if (connection) connection.release();
  }
}