import { verifyToken } from '../../lib/auth';
import { query } from '../../lib/db';
import { v4 as uuidv4 } from 'uuid';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      console.log('No token provided');
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    console.log('Received token:', token);
    const decoded = verifyToken(token);
    console.log('Decoded token:', decoded);
    if (!decoded) {
      return res.status(401).json({ message: 'Unauthorized: Invalid token' });
    }

    const { resource_type, resource_id, expires_at, allowed_emails } = req.body;
    console.log('Request body:', req.body);

    if (resource_type !== 'Sample' || !resource_id) {
      return res.status(400).json({ message: 'Invalid resource type or ID' });
    }

    const sample = await query(
      'SELECT * FROM biological_samples WHERE sample_id = ? AND user_id = ?',
      [resource_id, decoded.userId]
    );
    console.log('Sample query result:', sample);
    if (!sample.length) {
      return res.status(404).json({ message: 'Sample not found or you do not have permission' });
    }

    const shareToken = uuidv4();
    console.log('Generated share token:', shareToken);
    const result = await query(
      'INSERT INTO shared_links (resource_type, resource_id, created_by, token, expires_at, allowed_emails) VALUES (?, ?, ?, ?, ?, ?)',
      [resource_type, resource_id, decoded.userId, shareToken, expires_at || null, allowed_emails || null]
    );
    console.log('Insert result:', result);

    const adminRows = await query(
      'SELECT id FROM users WHERE role = ?',
      ['Admin']
    );
    const adminIds = adminRows.map(row => row.id);

    for (const adminId of adminIds) {
      await query(
        'INSERT INTO notifications (user_id, type, title, body, data, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
        [
          adminId,
          'sample_shared',
          'Sample Shared',
          `Sample ${resource_id} was shared by user ${decoded.userId}.`,
          JSON.stringify({ sample_id: resource_id, userId: decoded.userId, allowed_emails }),
          new Date().toISOString().slice(0, 19).replace('T', ' '),
        ]
      );
    }

    console.log(`Notified ${adminIds.length} admins about shared sample: ${resource_id}`);

    return res.status(200).json({
      token: shareToken,
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('Share sample error:', error.message, error.stack);
    return res.status(500).json({ message: 'Internal server error: ' + error.message });
  }
}