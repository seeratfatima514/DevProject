require('dotenv').config();
const nodemailer = require('nodemailer');

async function testGmail() {
  console.log('Testing Gmail SMTP Config:', {
    host: process.env.SMTP_HOST,
    port: process.env.SMTP_PORT,
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS ? '[REDACTED]' : undefined,
  });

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
    await transporter.sendMail({
      from: `"Mobile Bio Lab" <${process.env.SMTP_USER}>`,
      to: '........@gmail.com', // Replace with a real email
      subject: 'Test Email from Gmail SMTP',
      text: 'This is a test email from Gmail SMTP',
      html: '<p>This is a test email from Gmail SMTP</p>',
    });
    console.log('Test email sent successfully');
  } catch (error) {
    console.error('Test email error:', error);
  }
}

testGmail(); 