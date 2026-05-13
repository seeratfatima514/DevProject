import pool from '../../lib/db';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { logActivity } from '../../lib/activity'; 

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { username, password } = req.body;
  if (!username || !password) {
    console.error('Missing username or password:', { username });
    return res.status(400).json({ message: 'Please provide both username and password' });
  }

  let connection;
  try {
    connection = await pool.getConnection();  

    const [rows] = await connection.execute(
      'SELECT id, username, password_hash, role, is_verified, is_approved, vu_id FROM users WHERE username = ?',
      [username]
    );
    if (rows.length === 0) {
      console.error('User not found:', username);
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const user = rows[0];
    if (!user.is_verified) {
      console.error('User not verified:', { vu_id: user.vu_id, username });
      return res.status(403).json({ message: 'Account not verified. Please check your email for the activation link.' });
    }
    if (!user.is_approved) {
      console.error('User not approved:', { vu_id: user.vu_id, username });
      return res.status(403).json({ message: 'Account not approved by admin. Please contact support.' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      console.error('Password mismatch for:', { vu_id: user.vu_id, username });
      return res.status(401).json({ message: 'Invalid username or password' });
    }

    const token = jwt.sign({ userId: user.id, role: user.role, vu_id: user.vu_id }, process.env.JWT_SECRET, { expiresIn: '1h' });

    await logActivity(
      connection,
      user.id,
      'login',
      `User logged in: ${username}`, 
      { ip: req.headers['x-forwarded-for'] || req.socket.remoteAddress }
    );

    console.log('Login successful:', { userId: user.id, vu_id: user.vu_id, role: user.role });

    return res.status(200).json({ token, role: user.role, vu_id: user.vu_id, message: 'Login successful' });
  } catch (error) {
    console.error('Login error:', error.message);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  } finally {
    if (connection) connection.release();  
  }
}