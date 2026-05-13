import db from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed' });

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const [rows] = await db.execute(`
      SELECT al.*, u.vu_email as admin_email 
      FROM admin_logs al
      LEFT JOIN users u ON al.admin_user_id = u.id
      ORDER BY al.created_at DESC
      LIMIT 100
    `);

    res.status(200).json(rows);
  } catch (err) {
    console.error('Logs API error:', err);
    res.status(500).json({ message: 'Failed to fetch logs' });
  }
}