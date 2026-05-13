import { getConnection } from '../../lib/db';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { logActivity } from '../../lib/activity';

dotenv.config();

export default async function handler(req, res) {
  let connection;
  try {
    connection = await getConnection();
  } catch (dbErr) {
    console.error('Server: Database connection error:', dbErr.message, dbErr.code);
    return res.status(500).json({ message: 'Failed to connect to database', error: dbErr.message });
  }

  if (req.method === 'GET') {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'Unauthorized: No token provided' });
      }

      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const [rows] = await connection.execute(
        'SELECT id, sample_id, collection_date AS collected_at, collection_time AS time, sample_type AS type, geolocation, field_conditions AS conditions, notes FROM biological_samples WHERE user_id = ?',
        [decoded.userId]
      );

      const samples = rows.map(row => {
        let geolocation = { latitude: '', longitude: '' };
        let conditions = { pH: '', temperature: '' };

        try {
          if (row.geolocation) geolocation = JSON.parse(row.geolocation);
        } catch (err) {
          console.warn(`Server: Invalid JSON in geolocation for sample_id ${row.sample_id}:`, err.message);
        }

        try {
          if (row.conditions) conditions = JSON.parse(row.conditions);
        } catch (err) {
          console.warn(`Server: Invalid JSON in conditions for sample_id ${row.sample_id}:`, err.message);
        }

        return {
          id: row.id,
          sample_id: row.sample_id,
          collected_at: row.collected_at ? new Date(row.collected_at).toISOString() : '',
          time: row.time || '',
          type: row.type || '',
          geolocation,
          conditions,
          notes: row.notes || '',
        };
      });

      await connection.release();
      return res.status(200).json({ samples, message: rows.length === 0 ? 'No samples found' : undefined });
    } catch (err) {
      console.error('Server: Samples fetch error:', err.message, err.sqlMessage, err.sql);
      await connection.release();
      if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ message: 'Unauthorized: Invalid token' });
      }
      return res.status(500).json({ message: 'Server error: ' + err.message });
    }
  }

  if (req.method === 'POST') {
    const { sample_id, collected_at, time, type, geolocation, conditions, notes } = req.body;

    if (!sample_id || !collected_at || !time || !type || !conditions || !conditions.pH || !conditions.temperature) {
      await connection.release();
      return res.status(400).json({ message: 'Missing required fields' });
    }

    let formattedCollectedAt;
    try {
      const date = new Date(collected_at);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid date format');
      }
      formattedCollectedAt = date.toISOString().slice(0, 19).replace('T', ' ');
    } catch (err) {
      console.error('Server: Invalid collected_at format:', collected_at, err.message);
      await connection.release();
      return res.status(400).json({ message: 'Invalid collected_at format' });
    }

    if (geolocation && (typeof geolocation.latitude !== 'string' && typeof geolocation.latitude !== 'number' || typeof geolocation.longitude !== 'string' && typeof geolocation.longitude !== 'number')) {
      await connection.release();
      return res.status(400).json({ message: 'Invalid geolocation format' });
    }
    if (conditions && (typeof conditions.pH !== 'string' && typeof conditions.pH !== 'number' || typeof conditions.temperature !== 'string' && typeof conditions.temperature !== 'number')) {
      await connection.release();
      return res.status(400).json({ message: 'Invalid conditions format' });
    }

    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        await connection.release();
        return res.status(401).json({ message: 'Unauthorized: No token provided' });
      }

      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const [result] = await connection.execute(
        'INSERT INTO biological_samples (sample_id, user_id, collection_date, collection_time, sample_type, geolocation, field_conditions, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          sample_id,
          decoded.userId,
          formattedCollectedAt,
          time,
          type,
          geolocation ? JSON.stringify(geolocation) : null,
          JSON.stringify(conditions),
          notes || null,
        ]
      );

      if (result.affectedRows === 0) {
        await connection.release();
        return res.status(500).json({ message: 'Failed to add sample' });
      }

      await logActivity(connection, decoded.userId, 'add_sample', `Added sample: ${sample_id}`, {
        sample_id,
        type,
        collection_date: formattedCollectedAt,
        collection_time: time,
      });

      const [existingNotifications] = await connection.execute(
        'SELECT id FROM notifications WHERE type = ? AND JSON_EXTRACT(data, "$.sample_id") = ? AND created_at > NOW() - INTERVAL 1 MINUTE',
        ['new_sample', sample_id]
      );

      if (existingNotifications.length === 0) {
        const [adminRows] = await connection.execute(
          'SELECT id FROM users WHERE role = ?',
          ['Admin']
        );

        const adminIds = adminRows
          .map(row => row.id)
          .filter(id => id !== decoded.userId); 

        for (const adminId of adminIds) {
          await connection.execute(
            'INSERT INTO notifications (user_id, type, title, body, data, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
            [
              adminId,
              'new_sample',
              'New Sample Added',
              `A new sample (${sample_id}) of type ${type} was added by user ${decoded.userId}.`,
              JSON.stringify({ sample_id, type, userId: decoded.userId }),
              new Date().toISOString().slice(0, 19).replace('T', ' '),
            ]
          );
        }

        console.log(`Notified ${adminIds.length} admins about new sample: ${sample_id}`);
      } else {
        console.log(`Skipped duplicate notification for sample: ${sample_id}`);
      }

      await connection.release();
      return res.status(200).json({
        id: result.insertId,
        sample_id,
        collected_at,
        time,
        type,
        geolocation: geolocation || { latitude: '', longitude: '' },
        conditions,
        notes,
      });
    } catch (err) {
      console.error('Server: Add sample error:', err.message, err.sqlMessage, err.sql);
      await connection.release();
      if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ message: 'Unauthorized: Invalid token' });
      }
      return res.status(500).json({ message: 'Server error: ' + err.message });
    }
  }

  await connection.release();
  return res.status(405).json({ message: 'Method Not Allowed' });
}