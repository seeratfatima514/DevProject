import { getConnection } from '../../lib/db';
import { verifyToken } from '../../lib/auth';
import { logActivity } from '../../lib/activity';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  let connection;
  try {
    connection = await getConnection();

    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const decoded = verifyToken(token);
    if (!['Student', 'Researcher', 'Technician', 'Admin'].includes(decoded.role)) {
      return res.status(403).json({ message: 'Forbidden: Invalid role' });
    }

    const { slot_date, slot_time } = req.body;
    if (!slot_date || !slot_time) {
      return res.status(400).json({ message: 'Missing slot_date or slot_time' });
    }

    let formattedSlotDate;
    try {
      const date = new Date(slot_date);
      if (isNaN(date.getTime())) throw new Error('Invalid date');
      formattedSlotDate = date.toISOString().slice(0, 10);
    } catch (err) {
      return res.status(400).json({ message: 'Invalid slot_date format, expected YYYY-MM-DD' });
    }

    if (!/^[0-2][0-9]:[0-5][0-9]:[0-5][0-9]$/.test(slot_time)) {
      return res.status(400).json({ message: 'Invalid slot_time format, expected HH:MM:SS' });
    }

    const [existing] = await connection.execute(
      'SELECT id FROM reservations WHERE slot_date = ? AND slot_time = ? AND status IN (?, ?)',
      [formattedSlotDate, slot_time, 'pending', 'confirmed']
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Slot already reserved' });
    }

    const [result] = await connection.execute(
      'INSERT INTO reservations (user_id, slot_date, slot_time, status) VALUES (?, ?, ?, ?)',
      [decoded.userId, formattedSlotDate, slot_time, 'pending']
    );

    await logActivity(connection, decoded.userId, 'reserve_slot', `Reserved slot: ${formattedSlotDate} ${slot_time}`, {
      reservationId: result.insertId,
      slot_date: formattedSlotDate,
      slot_time
    });

    const [existingNotifications] = await connection.execute(
      'SELECT id FROM notifications WHERE type = ? AND JSON_EXTRACT(data, "$.reservationId") = ? AND created_at > NOW() - INTERVAL 1 MINUTE',
      ['reservation_created', result.insertId]
    );

    if (existingNotifications.length === 0) {
      const [userRows] = await connection.execute('SELECT first_name, last_name FROM users WHERE id = ?', [decoded.userId]);
      const userName = userRows[0] ? `${userRows[0].first_name} ${userRows[0].last_name}`.trim() : `User ID ${decoded.userId}`;

      const [admins] = await connection.execute('SELECT id FROM users WHERE role = ?', ['Admin']);
      const notificationPromises = admins.map(admin =>
        connection.execute(
          'INSERT INTO notifications (user_id, type, title, body, data, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            admin.id, 'reservation_created', 'New Slot Reservation',
            `${userName} reserved a slot on ${formattedSlotDate} at ${slot_time}.`,
            JSON.stringify({ reservationId: result.insertId, userId: decoded.userId, slot_date: formattedSlotDate, slot_time }),
            0, new Date().toISOString().slice(0, 19).replace('T', ' ')
          ]
        )
      );
      await Promise.all(notificationPromises);
    }

    await connection.release();
    res.status(200).json({ message: 'Slot reserved successfully', reservationId: result.insertId });
  } catch (error) {
    console.error('Error reserving slot:', error);
    if (connection) await connection.release();
    res.status(500).json({ message: `Internal server error: ${error.message}` });
  }
}