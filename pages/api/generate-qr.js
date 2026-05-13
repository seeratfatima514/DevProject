import { getConnection } from '../../lib/db';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  let connection;
  try {
    connection = await getConnection();
  } catch (dbErr) {
    console.error('Server: Database connection error:', dbErr.message, dbErr.code);
    return res.status(500).json({ message: 'Failed to connect to database', error: dbErr.message });
  }

  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      await connection.release();
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.userId) {
      await connection.release();
      return res.status(401).json({ message: 'Unauthorized: Invalid token' });
    }

    const [samples] = await connection.execute(
      'SELECT sample_id, geolocation, notes FROM biological_samples WHERE user_id = ?',
      [decoded.userId]
    );

    const qrCodes = await Promise.all(
      samples.map(async (sample) => {
        try {
          let location = 'N/A';
          try {
            const geolocation = sample.geolocation
              ? typeof sample.geolocation === 'string'
                ? JSON.parse(sample.geolocation)
                : sample.geolocation
              : null;
            location = geolocation && geolocation.latitude && geolocation.longitude
              ? `Lat: ${geolocation.latitude}, Lon: ${geolocation.longitude}`
              : 'N/A';
          } catch (err) {
            console.warn(`Server: Failed to parse geolocation for sample_id ${sample.sample_id}:`, err.message);
          }

          const qrData = JSON.stringify({
            sample_id: sample.sample_id,
            code_value: `QR_${sample.sample_id}_${Date.now()}`,
            location: location,
            notes: sample.notes || 'No notes provided',
          });

          const qrCode = await QRCode.toDataURL(qrData);
          return { sample_id: sample.sample_id, qrCode };
        } catch (err) {
          console.error(`Server: QR code generation error for sample_id ${sample.sample_id}:`, err.message);
          return { sample_id: sample.sample_id, error: 'Failed to generate QR code' };
        }
      })
    );

    await connection.release();
    return res.status(200).json({ qrCodes, message: qrCodes.length === 0 ? 'No QR codes generated' : undefined });
  } catch (err) {
    console.error('Server: Generate QR error:', {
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