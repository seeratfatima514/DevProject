const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: parseInt(process.env.SMTP_PORT),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
  debug: true,
  logger: true,
});

async function sendActivationEmail(toEmail, activationToken) {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS || !process.env.NEXT_PUBLIC_BASE_URL) {
      console.error('Gmail credentials or base URL missing:', {
        SMTP_USER: process.env.SMTP_USER || 'undefined',
        SMTP_PASS: process.env.SMTP_PASS ? '[REDACTED]' : 'undefined',
        NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || 'undefined',
      });
      throw new Error('Gmail configuration or base URL missing');
    }
    const activationLink = `${process.env.NEXT_PUBLIC_BASE_URL}/activate?token=${encodeURIComponent(activationToken)}`;
    const mailOptions = {
      from: process.env.SMTP_USER,
      to: toEmail,
      subject: 'Activate Your MOBILE BIO LAB Account',
      text: `Click this link to activate your account: ${activationLink}`,
      html: `<p>Click <a href="${activationLink}">here</a> to activate your account.</p>`,
    };
    const info = await transporter.sendMail(mailOptions);
    console.log('Activation email sent to:', toEmail, 'Token:', activationToken, 'Link:', activationLink);
    return info;
  } catch (error) {
    console.error('Email error for:', toEmail, 'Error:', error.message, error.stack);
    throw new Error(`Failed to send activation email: ${error.message}`);
  }
}

async function sendPasswordResetEmail(toEmail, resetToken) {
  try {
    if (!process.env.SMTP_USER || !process.env.SMTP_PASS || !process.env.NEXT_PUBLIC_BASE_URL) {
      console.error('Gmail credentials or base URL missing:', {
        SMTP_USER: process.env.SMTP_USER || 'undefined',
        SMTP_PASS: process.env.SMTP_PASS ? '[REDACTED]' : 'undefined',
        NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || 'undefined',
      });
      throw new Error('Gmail configuration or base URL missing');
    }
    const resetLink = `${process.env.NEXT_PUBLIC_BASE_URL}/reset-password?token=${encodeURIComponent(resetToken)}`;
    const mailOptions = {
      from: process.env.SMTP_USER,
      to: toEmail,
      subject: 'Mobile Bio Lab Password Reset',
      text: `You requested a password reset. Click this link to reset your password: ${resetLink}\nThis link will expire in 1 hour.`,
      html: `<p>You requested a password reset for Mobile Bio Lab.</p><p>Click <a href="${resetLink}">here</a> to reset your password.</p><p>This link will expire in 1 hour.</p>`,
    };
    const info = await transporter.sendMail(mailOptions);
    console.log('Password reset email sent to:', toEmail, 'Token:', resetToken, 'Link:', resetLink);
    return info;
  } catch (error) {
    console.error('Password reset email error for:', toEmail, 'Error:', error.message, error.stack);
    throw new Error(`Failed to send password reset email: ${error.message}`);
  }
}

module.exports = { sendActivationEmail, sendPasswordResetEmail };