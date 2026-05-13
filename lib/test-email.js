const { sendActivationEmail } = require('./lib/email');

async function test() {
  try {
    await sendActivationEmail('test@example.com', 'http://localhost:3000/activate?token=test');
    console.log('Test email sent successfully');
  } catch (error) {
    console.error('Test email error:', error.message);
  }
}

test();
