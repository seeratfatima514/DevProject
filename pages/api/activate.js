import pool from '../../lib/db';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { token, id } = req.query;
  if (!token || !id) {
    console.error('Missing query parameters:', { token, id });
    return res.status(400).json({ message: 'Activating account, please wait' });
  }

  console.log('Activating user with VU ID:', id, 'Token:', token);

  try {
    const [rows] = await pool.execute(
      'SELECT id, vu_id, is_verified, activation_token FROM users WHERE vu_id = ? AND activation_token = ?',
      [id, token]
    );

    if (rows.length === 0) {
      console.error('No user found for VU ID:', id, 'Token:', token);
      return res.status(400).json({ message: 'Invalid token or VU ID' });
    }

    const user = rows[0];
    if (user.is_verified) {
      console.log('User already verified:', user.vu_id);
      return res.status(400).json({ message: 'Account already verified' });
    }

    await pool.execute('UPDATE users SET is_verified = TRUE, activation_token = NULL WHERE id = ?', [user.id]);
    console.log('User verified:', user.vu_id);

    return res.status(200).json({ message: 'Account activated successfully' });
  } catch (error) {
    console.error('Activation error:', error.message);
    return res.status(500).json({ message: `Failed to activate account: ${error.message}` });
  }
}