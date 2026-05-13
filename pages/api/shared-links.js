import { verifyToken } from '../../lib/auth';
import { getConnection } from '../../lib/db'; 

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  let connection;
  try {
    connection = await getConnection();
  } catch (dbErr) {
    console.error('Server: Database connection error:', {
      message: dbErr.message,
      code: dbErr.code,
      stack: dbErr.stack,
    });
    return res.status(500).json({ message: 'Failed to connect to database', error: dbErr.message });
  }

  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      console.log('No token provided');
      await connection.release();
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    console.log('Received token:', token);
    const decoded = verifyToken(token);
    console.log('Decoded token:', decoded);
    if (!decoded) {
      await connection.release();
      return res.status(401).json({ message: 'Unauthorized: Invalid token' });
    }

    const resourceType = req.query.resource_type || 'Sample';
    if (!['Sample', 'Report'].includes(resourceType)) {
      await connection.release();
      return res.status(400).json({ message: 'Invalid resource_type' });
    }

    const links = await connection.execute(
      'SELECT resource_type, resource_id, token, created_at FROM shared_links WHERE created_by = ? AND resource_type = ?',
      [decoded.userId, resourceType]
    );

    console.log('Fetched links:', links[0]);
    await connection.release();
    return res.status(200).json({ links: links[0] }); 
  } catch (error) {
    console.error('Fetch shared links error:', error.message, error.stack);
    await connection.release();
    return res.status(500).json({ message: 'Internal server error: ' + error.message });
  }
}