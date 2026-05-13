import pool from '../../lib/db';
import { v4 as uuidv4 } from 'uuid';
import { sendPasswordResetEmail } from '../../lib/email';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    console.error('Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { vu_email } = req.body;
  if (!vu_email) {
    console.error('Missing email:', { vu_email });
    return res.status(400).json({ message: 'Please provide an email address' });
  }

  if (!process.env.SMTP_USER || !process.env.SMTP_PASS || !process.env.NEXT_PUBLIC_BASE_URL) {
    console.error('Missing configuration:', {
      SMTP_USER: process.env.SMTP_USER || 'undefined',
      SMTP_PASS: process.env.SMTP_PASS ? '[REDACTED]' : 'undefined',
      NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || 'undefined',
    });
    return res.status(500).json({ message: 'Server error: Configuration missing' });
  }

  console.log('Environment variables loaded:', {
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASS: process.env.SMTP_PASS ? '[REDACTED]' : 'undefined',
    NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || 'undefined',
  });

  try {
    const [rows] = await pool.execute('SELECT id FROM users WHERE vu_email = ?', [vu_email]);
    if (rows.length === 0) {
      console.error('User not found:', vu_email);
      return res.status(404).json({ message: 'No account found with this email' });
    }

    const user = rows[0];
    const resetToken = uuidv4();
    const resetTokenExpiry = new Date(Date.now() + 3600000); 

    const [updateResult] = await pool.execute(
      'UPDATE users SET reset_token = ?, reset_token_expiry = ? WHERE id = ?',
      [resetToken, resetTokenExpiry, user.id]
    );
    console.log('Database update result:', {
      affectedRows: updateResult.affectedRows,
      vu_email,
      resetToken,
      resetTokenExpiry,
    });

    await sendPasswordResetEmail(vu_email, resetToken);
    console.log('Password reset email sent to:', vu_email, 'Token:', resetToken);

    return res.status(200).json({ message: 'Password reset link sent to your email' });
  } catch (error) {
    console.error('Forgot password error:', error.message, error.stack);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  }
}