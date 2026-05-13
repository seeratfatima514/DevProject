import pool from '../../../lib/db';
import nodemailer from 'nodemailer';
import { v4 as uuidv4 } from 'uuid';
import { adminOnly } from '../../../lib/adminMiddleware';

const emailSentCache = new Map();

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  const admin = adminOnly(req, res);
  if (!admin) {
    return res.status(401).json({ message: 'Unauthorized: Admin access required' });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { userId } = req.body;
  if (!userId || isNaN(userId)) {
    return res.status(400).json({ message: 'Invalid or missing userId' });
  }

  console.log('Verifying user:', userId);
  console.log('SMTP Config:', {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS ? '[REDACTED]' : undefined,
  });

  try {
    const cacheKey = `email_${userId}`;
    if (emailSentCache.has(cacheKey)) {
      const lastSent = emailSentCache.get(cacheKey);
      if (Date.now() - lastSent < 60000) {
        return res.status(429).json({ message: 'Please wait before resending email' });
      }
    }

    const [rows] = await pool.execute('SELECT vu_email, first_name, is_verified, vu_id FROM users WHERE id = ?', [userId]);
    if (rows.length === 0) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (rows[0].is_verified) {
      return res.status(400).json({ message: 'User already verified' });
    }

    const user = rows[0];
    const activationToken = uuidv4();

    await pool.execute('UPDATE users SET activation_token = ? WHERE id = ?', [activationToken, userId]);

    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.SMTP_PORT) || 587,
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: {
        rejectUnauthorized: false,
      },
      logger: true,
      debug: true,
    });

    try {
      await transporter.verify();
      console.log('SMTP connection verified');
    } catch (error) {
      console.error('SMTP connection error:', error);
      return res.status(500).json({ message: `Failed to connect to SMTP server: ${error.message}` });
    }

    const activationLink = `http://localhost:3000/activate?token=${activationToken}&id=${user.vu_id}`;
    const mailOptions = {
      from: `"Mobile Bio Lab" <${process.env.SMTP_USER}>`,
      to: user.vu_email,
      subject: 'Activate Your MOBILE BIO LAB Account',
      html: `
        <h2>Hello ${user.first_name},</h2>
        <p>Please activate your account by clicking the link below:</p>
        <a href="${activationLink}" style="background-color: #4CAF50; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">Activate Now 180406878</a>
        <p>If you did not request this, please ignore this email.</p>
      `,
    };

    const info = await transporter.sendMail(mailOptions);
    console.log('Email sent to:', user.vu_email, 'Message ID:', info.messageId);

    emailSentCache.set(cacheKey, Date.now());

    return res.status(200).json({ message: 'Activation email sent successfully' });
  } catch (error) {
    console.error('Verify error:', error.message);
    return res.status(500).json({ message: `Failed to send email: ${error.message}` });
  }
}