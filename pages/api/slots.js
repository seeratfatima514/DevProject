import { getConnection } from '../../lib/db';
import { verifyToken } from '../../lib/auth';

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
      await connection.release();
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const decoded = verifyToken(token);
    if (!['Student', 'Researcher', 'Technician', 'Admin'].includes(decoded.role)) {
      await connection.release();
      return res.status(403).json({ message: 'Forbidden: Invalid role' });
    }

    const { start_date, end_date } = req.query;
    const today = new Date();
    const startDate = start_date ? new Date(start_date) : today;
    const endDate = end_date ? new Date(end_date) : new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

    if (start_date && isNaN(startDate.getTime())) {
      await connection.release();
      return res.status(400).json({ message: 'Invalid start_date format' });
    }
    if (end_date && isNaN(endDate.getTime())) {
      await connection.release();
      return res.status(400).json({ message: 'Invalid end_date format' });
    }

    const slots = [];
    const timeSlots = ['09:00:00', '11:00:00', '13:00:00', '15:00:00'];

    for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
      const dateString = date.toISOString().split('T')[0];
      timeSlots.forEach(time => {
        slots.push({ date: dateString, time });
      });
    }

    const reservedSlots = await connection.execute(
      'SELECT slot_date, slot_time FROM reservations WHERE status IN (?, ?) AND slot_date >= ? AND slot_date <= ?',
      ['pending', 'confirmed', startDate.toISOString().split('T')[0], endDate.toISOString().split('T')[0]]
    );

    const availableSlots = slots.filter(slot => {
      return !reservedSlots[0].some(
        reserved => reserved.slot_date === slot.date && reserved.slot_time === slot.time
      );
    });

    await connection.release();
    res.status(200).json({ slots: availableSlots });
  } catch (error) {
    console.error('Error fetching slots:', error.message, error.stack);
    await connection.release();
    res.status(500).json({ message: `Internal server error: ${error.message}` });
  }
}