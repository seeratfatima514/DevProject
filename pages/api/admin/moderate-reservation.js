import pool from '../../../lib/db';  
import { verifyToken } from '../../../lib/auth';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  let connection;
  try {
    connection = await pool.getConnection(); 

    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const decoded = verifyToken(token);
    if (decoded.role !== 'Admin') {
      return res.status(403).json({ message: 'Forbidden: Admin access required' });
    }

    const { reservationId, status } = req.body;
    if (!reservationId || !['confirmed', 'cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Invalid reservation ID or status' });
    }

    const [resRows] = await connection.execute(
      `SELECT u.vu_email, r.slot_date, r.slot_time 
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
      'UPDATE reservations SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
      [status, reservationId]
    );

    const action = status === 'confirmed' ? 'approve_reservation' : 'cancel_reservation';
    await connection.execute(
      `INSERT INTO admin_logs 
       (admin_user_id, action, target_table, target_id, details, created_at) 
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        decoded.userId,
        action,
        'reservations',
        reservationId,
        JSON.stringify({
          vu_email,
          slot_date,
          slot_time,
          message: `Admin ${status === 'confirmed' ? 'confirmed' : 'cancelled'} reservation`
        })
      ]
    );

    res.status(200).json({ message: `Reservation ${status} successfully` });
  } catch (error) {
    console.error('Error moderating reservation:', error);
    res.status(500).json({ message: `Internal server error: ${error.message}` });
  } finally {
    if (connection) connection.release();
  }
}