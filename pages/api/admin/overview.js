import db from '../../../lib/db'; 

export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).json({ message: 'Method not allowed' });

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ message: 'Unauthorized' });

  try {
    const [totalUsers] = await db.execute('SELECT COUNT(*) as count FROM users');
    const [pendingUsers] = await db.execute('SELECT COUNT(*) as count FROM users WHERE is_approved = 0');
    const [totalSamples] = await db.execute('SELECT COUNT(*) as count FROM biological_samples');
    const [recentLogs] = await db.execute('SELECT COUNT(*) as count FROM admin_logs WHERE created_at');
    const [recentActivities] = await db.execute('SELECT COUNT(*) as count FROM activity_history WHERE created_at');

    res.status(200).json({
      totalUsers: totalUsers[0].count,
      pendingUsers: pendingUsers[0].count,
      totalSamples: totalSamples[0].count,
      recentLogs: recentLogs[0].count,
      recentActivities: recentActivities[0].count,
    });
  } catch (err) {
    console.error('Overview API error:', err);
    res.status(500).json({ message: 'Server error' });
  }
}