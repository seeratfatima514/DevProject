import pool from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed' });

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Unauthorized' });

  let connection;
  try {
    connection = await pool.getConnection();

    const [rows] = await connection.execute(`
      SELECT id, user_id, activity_type, description, metadata, created_at
      FROM activity_history
      ORDER BY created_at DESC
      LIMIT 100
    `);

    return res.status(200).json(rows);
  } catch (err) {
    console.error('Activity API error:', err);
    return res.status(500).json({ message: 'Failed to fetch activity' });
  } finally {
    if (connection) connection.release();
  }
}