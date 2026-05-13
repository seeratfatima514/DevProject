import { query } from '../../../lib/db'; 
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  const { id } = req.query;

  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['PATCH']);
    return res.status(405).json({ message: `Method ${req.method} not allowed` });
  }

  if (!id || isNaN(parseInt(id))) {
    console.warn('Invalid notification ID received:', id);
    return res.status(400).json({ message: 'Invalid notification ID' });
  }

  try {
    const token = req.headers.authorization?.startsWith('Bearer ')
      ? req.headers.authorization.split(' ')[1]
      : null;
    if (!token) {
      console.warn('No authentication token provided');
      return res.status(401).json({ message: 'No authentication token provided' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
      console.log('Decoded JWT:', decoded); 
    } catch (err) {
      console.error('JWT verification error:', {
        error: err.message,
        token: token.slice(0, 10) + '...',
      });
      return res.status(401).json({ message: 'Invalid or expired token' });
    }

    const userId = decoded.userId; 
    if (!userId || isNaN(userId)) {
      console.error('Invalid token: userId missing or invalid', { decoded });
      return res.status(401).json({ message: 'Invalid token: userId not found or invalid' });
    }

    console.log(`Attempting to mark notification ${id} as read for userId: ${userId}`);

    const result = await query(
      'UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?',
      [parseInt(id), parseInt(userId)]
    );

    if (result.affectedRows === 0) {
      console.warn(`Notification ${id} not found or not owned by user ${userId}`);
      return res.status(404).json({
        message: 'Notification not found or you do not have permission to mark it as read',
      });
    }

    console.log(`Notification ${id} marked as read for user ${userId}`);
    return res.status(200).json({ message: 'Notification marked as read' });
  } catch (err) {
    console.error('Error marking notification as read:', {
      notificationId: id,
      error: err.message,
      stack: err.stack,
    });
    return res.status(500).json({
      message: 'Failed to mark notification as read',
      error: err.message,
    });
  }
}