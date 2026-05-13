import jwt from 'jsonwebtoken';
import pool from '../../lib/db';

export default async function handler(req, res) {
  const token = req.headers.authorization?.replace('Bearer ', '');
  if (!token) {
    console.error('No token provided in request');
    return res.status(401).json({ message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret');
    const userId = decoded.userId;

    if (!userId) {
      console.error('No userId found in decoded token:', decoded);
      return res.status(401).json({ message: 'Invalid token: User ID not found' });
    }

    if (req.method === 'GET') {
      const isRead = req.query.is_read !== undefined ? parseInt(req.query.is_read) : null;
      const page = parseInt(req.query.page) || 1;
      const limit = parseInt(req.query.limit) || 50;
      const offset = (page - 1) * limit;

      let query = `
        SELECT id, user_id, type, title, body, data, is_read
        FROM notifications
        WHERE (user_id = ? OR user_id = 0)
        AND title IS NOT NULL AND title != ""
        AND body IS NOT NULL AND body != ""
        AND type != 'reservation_created'
      `;
      const queryParams = [userId];

      if (isRead !== null) {
        query += ' AND is_read = ?';
        queryParams.push(isRead);
      }

      query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
      queryParams.push(limit, offset);

      console.log('Executing query with userId:', userId, 'isRead:', isRead, 'page:', page, 'limit:', limit);
      const [notifications] = await pool.query(query, queryParams);

      const validNotifications = notifications.filter(notification => {
        try {
          if (!notification.title?.trim() || !notification.body?.trim()) {
            console.warn(`Skipping notification ID ${notification.id}: Empty title or body`, notification);
            return false;
          }
          return true;
        } catch (err) {
          console.warn(`Skipping notification ID ${notification.id}: Error processing`, err.message);
          return false;
        }
      });

      console.log('Fetched valid notifications:', validNotifications.length);
      res.status(200).json(validNotifications);
    } else if (req.method === 'POST') {
      const { user_id, type, title, body, data } = req.body;

      if (!type || !title || !body) {
        return res.status(400).json({ message: 'Missing required fields: type, title, body' });
      }

      const created_at = new Date().toISOString().slice(0, 19).replace('T', ' ');
      if (user_id === 0) {
        const [adminRows] = await pool.query(
          'SELECT id FROM users WHERE role = ?',
          ['Admin']
        );
        const adminIds = adminRows.map(row => row.id);

        if (adminIds.length === 0) {
          console.warn('No admins found for broadcasting notification');
          return res.status(400).json({ message: 'No admins found to notify' });
        }

        const notifications = adminIds.map(adminId => ({
          user_id: adminId,
          type,
          title,
          body,
          data: data ? JSON.stringify(data) : null,
          created_at,
        }));

        const notificationPromises = notifications.map(notification =>
          pool.query(
            'INSERT INTO notifications (user_id, type, title, body, data, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
            [
              notification.user_id,
              notification.type,
              notification.title,
              notification.body,
              notification.data,
              notification.created_at,
            ]
          )
        );

        await Promise.all(notificationPromises);
        console.log(`Broadcasted notification to ${adminIds.length} admins:`, { type, title });
        return res.status(201).json({ message: 'Notifications sent to admins' });
      } else {
        await pool.query(
          'INSERT INTO notifications (user_id, type, title, body, data, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
          [
            user_id,
            type,
            title,
            body,
            data ? JSON.stringify(data) : null,
            created_at,
          ]
        );

        console.log('Notification created for user:', user_id, { type, title });
        return res.status(201).json({ message: 'Notification created' });
      }
    } else if (req.method === 'PUT') {
      const { notificationId } = req.body;
      if (!notificationId) {
        return res.status(400).json({ message: 'Notification ID is required' });
      }

      await pool.query(
        'UPDATE notifications SET is_read = 1 WHERE id = ? AND (user_id = ? OR user_id = 0)',
        [notificationId, userId]
      );

      console.log(`Marked notification ${notificationId} as read for user ${userId}`);
      return res.status(200).json({ message: 'Notification marked as read' });
    } else {
      return res.status(405).json({ message: 'Method not allowed' });
    }
  } catch (err) {
    console.error(`Notifications ${req.method} error:`, err.message);
    res.status(500).json({ message: `Failed to process notifications: ${err.message}` });
  }
}