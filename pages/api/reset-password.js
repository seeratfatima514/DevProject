import pool from '../../lib/db';
import bcrypt from 'bcryptjs';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { token, password } = req.body;
  if (!token || !password) {
    console.error('Missing token or password:', { token });
    return res.status(400).json({ message: 'Please provide both token and new password' });
  }

  try {
    const [rows] = await pool.execute(
      'SELECT id, reset_token_expiry FROM users WHERE reset_token = ?',
      [token]
    );
    if (rows.length === 0) {
      console.error('Invalid token:', token);
      return res.status(400).json({ message: 'Invalid reset token. Please request a new link.' });
    }

    const user = rows[0];
    const now = new Date();
    if (now > new Date(user.reset_token_expiry)) {
      console.error('Token expired for user:', user.id, 'Token:', token);
      return res.status(400).json({ message: 'Reset token has expired. Please request a new link.' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const [updateResult] = await pool.execute(
      'UPDATE users SET password_hash = ?, reset_token = NULL, reset_token_expiry = NULL WHERE reset_token = ?',
      [password_hash, token]
    );
    console.log('Password reset successful for user:', user.id, 'Token:', token, 'Update result:', updateResult.affectedRows);

    return res.status(200).json({ message: 'Password reset successful. You can now log in.' });
  } catch (error) {
    console.error('Reset password error:', error.message, error.stack);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
}