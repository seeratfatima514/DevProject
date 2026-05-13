import { getConnection } from '../../lib/db';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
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

  if (req.method === 'GET') {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        console.error('Server: Missing or invalid authorization header:', authHeader);
        await connection.release();
        return res.status(401).json({ message: 'Unauthorized: No token provided' });
      }

      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded.userId) {
        console.error('Server: Invalid token: No userId found');
        await connection.release();
        return res.status(401).json({ message: 'Unauthorized: Invalid token' });
      }

      const [rows] = await connection.execute(
        `SELECT s.id, s.sample_id, b.sample_id AS sample_code, s.scanned_by, s.code_value, s.scanned_at, s.location, s.notes
         FROM sample_qr_scans s
         LEFT JOIN biological_samples b ON s.sample_id = b.id
         WHERE s.scanned_by = ?`,
        [decoded.userId]
      );

      await connection.release();
      return res.status(200).json({ scans: rows, message: rows.length === 0 ? 'No QR scans found' : undefined });
    } catch (err) {
      console.error('Server: QR scans fetch error:', {
        message: err.message,
        sqlMessage: err.sqlMessage,
        sql: err.sql,
        stack: err.stack,
      });
      await connection.release();
      if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ message: 'Unauthorized: Invalid token' });
      }
      return res.status(500).json({ message: 'Server error: ' + err.message });
    }
  }

  if (req.method === 'POST') {
    const { code_value, location } = req.body;
    const authHeader = req.headers.authorization;

    if (!code_value) {
      console.error('Server: Missing code_value in request body');
      await connection.release();
      return res.status(400).json({ message: 'QR code value is required' });
    }

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      console.error('Server: No token provided or invalid auth header:', authHeader);
      await connection.release();
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      if (!decoded.userId) {
        console.error('Server: Invalid token: No userId found');
        await connection.release();
        return res.status(401).json({ message: 'Unauthorized: Invalid token' });
      }
      const userId = decoded.userId;

      let qrData;
      try {
        qrData = JSON.parse(code_value);
      } catch (parseErr) {
        console.error('Server: Failed to parse QR code_value as JSON:', parseErr.message);
        await connection.release();
        return res.status(400).json({ message: 'Invalid QR code format' });
      }

      if (!qrData.sample_id || !qrData.code_value) {
        console.error('Server: Missing required fields in QR data:', qrData);
        await connection.release();
        return res.status(400).json({ message: 'Invalid QR data: Missing sample_id or code_value' });
      }

      const [sample] = await connection.execute(
        'SELECT id FROM biological_samples WHERE sample_id = ?',
        [qrData.sample_id]
      );
      if (sample.length === 0) {
        await connection.release();
        return res.status(400).json({ message: 'Invalid sample_id: No matching sample found' });
      }
      const sampleId = sample[0].id;

      const [existingScan] = await connection.execute(
        'SELECT id FROM sample_qr_scans WHERE sample_id = ? AND code_value = ? AND scanned_by = ?',
        [sampleId, qrData.code_value, userId]
      );
      if (existingScan.length > 0) {
        await connection.release();
        return res.status(409).json({ message: 'QR code already scanned by this user' });
      }

      qrData.scanned_by = userId;
      qrData.scanned_at = new Date().toISOString().slice(0, 19).replace('T', ' ');

      const [insertResult] = await connection.execute(
        'INSERT INTO sample_qr_scans (sample_id, scanned_by, code_value, scanned_at, location, notes) VALUES (?, ?, ?, NOW(), ?, ?)',
        [sampleId, qrData.scanned_by, qrData.code_value, qrData.location || location || null, qrData.notes || null]
      );

      console.log('Server: Inserted QR scan with id:', insertResult.insertId);

      await connection.release();
      return res.status(200).json(qrData);
    } catch (err) {
      console.error('Server: QR scan processing error:', {
        message: err.message,
        sqlMessage: err.sqlMessage,
        sql: err.sql,
        stack: err.stack,
      });
      await connection.release();
      if (err.name === 'JsonWebTokenError') {
        return res.status(401).json({ message: 'Unauthorized: Invalid token' });
      }
      return res.status(500).json({ message: 'Server error', error: err.message });
    }
  }

  await connection.release();
  return res.status(405).json({ message: 'Method Not Allowed' });
}