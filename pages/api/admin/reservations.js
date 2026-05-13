import pool from '../../../lib/db';
import { verifyToken } from '../../../lib/auth';

export default async function handler(req, res) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ message: 'Unauthorized: No token provided' });
  }

  let connection;
  try {
    connection = await pool.getConnection();
    const decoded = verifyToken(token);

    if (decoded.role !== 'Admin') {
      return res.status(403).json({ message: 'Forbidden: Admin access required' });
    }

    if (req.method === 'POST') {
      const { reservationId, action } = req.body;
      if (!reservationId || !['approve', 'reject'].includes(action)) {
        return res.status(400).json({ message: 'Invalid request' });
      }

      const status = action === 'approve' ? 'confirmed' : 'rejected';

      const [resRows] = await connection.execute(
        `SELECT r.slot_date, r.slot_time, u.vu_email 
         FROM reservations r 
         JOIN users u ON r.user_id = u.id 
         WHERE r.id = ?`,
        [reservationId]
      );

      if (resRows.length === 0) {
        return res.status(404).json({ message: 'Reservation not found' });
      }

      const { vu_email, slot_date, slot_time } = resRows[0];

      await connection.execute(
        'UPDATE reservations SET status = ? WHERE id = ?',
        [status, reservationId]
      );

      await connection.execute(
        `INSERT INTO admin_logs 
         (admin_user_id, action, target_table, target_id, details, created_at) 
         VALUES (?, ?, ?, ?, ?, NOW())`,
        [
          decoded.userId,
          `${action}_reservation`,
          'reservations',
          reservationId,
          JSON.stringify({
            vu_email,
            slot_date,
            slot_time,
            message: `Admin ${action}d reservation`
          })
        ]
      );

      return res.status(200).json({ message: `Reservation ${action}d successfully` });
    }

    if (req.method === 'GET') {
      const [results] = await connection.execute(`
        SELECT r.id, r.slot_date, r.slot_time, r.status, u.vu_email AS user_email
        FROM reservations r
        JOIN users u ON r.user_id = u.id
        ORDER BY r.slot_date DESC, r.slot_time DESC
      `);
      return res.status(200).json(results);
    }

    return res.status(405).json({ message: 'Method not allowed' });

  } catch (error) {
    console.error('Reservations API error:', error);
    return res.status(500).json({ message: `Server error: ${error.message}` });
  } finally {
    if (connection) connection.release();
  }
}