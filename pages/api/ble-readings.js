import jwt from 'jsonwebtoken';
import { query } from '../../lib/db';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    console.warn('Method not allowed:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { device_identifier, sample_id, user_id, recorded_at, sensor_data, raw_payload } = req.body;
  console.log('Received /api/ble-readings request:', {
    device_identifier,
    sample_id,
    user_id,
    recorded_at,
    sensor_data,
    raw_payload,
  });

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.error('Missing or invalid authorization header');
    return res.status(401).json({ message: 'Authorization token missing or invalid' });
  }

  const token = authHeader.split(' ')[1];

  try {
    if (!process.env.JWT_SECRET) {
      console.error('JWT_SECRET is not set in environment variables');
      throw new Error('Server configuration error: JWT_SECRET missing');
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.userId) {
      console.error('Invalid token: userId missing');
      return res.status(401).json({ message: 'Invalid token' });
    }

    if (!device_identifier || !recorded_at || !sensor_data) {
      console.error('Missing required fields:', { device_identifier, recorded_at, sensor_data });
      return res.status(400).json({
        message: 'Missing required fields: device_identifier, recorded_at, and sensor_data are required',
      });
    }

    if (typeof sensor_data !== 'object' || sensor_data === null || sensor_data.temperature === undefined || sensor_data.pH === undefined) {
      console.error('Invalid sensor_data format:', sensor_data);
      return res.status(400).json({ message: 'sensor_data must include temperature and pH' });
    }

    if (typeof sensor_data.temperature !== 'number' || typeof sensor_data.pH !== 'number') {
      console.error('sensor_data contains non-numeric values:', sensor_data);
      return res.status(400).json({ message: 'sensor_data.temperature and sensor_data.pH must be numbers' });
    }

    let formatted_recorded_at;
    try {
      const date = new Date(recorded_at);
      if (isNaN(date.getTime())) {
        throw new Error('Invalid datetime format');
      }
      formatted_recorded_at = date
        .toLocaleString('en-CA', {
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: false,
        })
        .replace(/,/, '')
        .replace(/(\d+)\/(\d+)\/(\d+) (\d+):(\d+):(\d+)/, '$3-$1-$2 $4:$5:$6');
    } catch (err) {
      console.error('Invalid recorded_at format:', recorded_at, err.message);
      return res.status(400).json({ message: 'Invalid recorded_at format. Use ISO 8601 or YYYY-MM-DD HH:MM:SS' });
    }

    const deviceQuery = await query(
      'SELECT id FROM ble_devices WHERE device_identifier = ?',
      [device_identifier]
    );
    if (deviceQuery.length === 0) {
      console.error('Device not found:', device_identifier);
      return res.status(404).json({ message: `Device with identifier ${device_identifier} not found` });
    }
    const device_id = deviceQuery[0].id;

    let sampleIdValue = null;
    if (sample_id) {
      const sampleQuery = await query(
        'SELECT id FROM biological_samples WHERE sample_id = ?',
        [sample_id]
      );
      if (sampleQuery.length === 0) {
        console.error('Sample not found:', sample_id);
        return res.status(404).json({ message: `Sample with ID ${sample_id} not found` });
      }
      sampleIdValue = sampleQuery[0].id;
    }

    let userIdValue = null;
    if (user_id) {
      const userQuery = await query('SELECT id FROM users WHERE id = ?', [user_id]);
      if (userQuery.length === 0) {
        console.error('User not found:', user_id);
        return res.status(404).json({ message: `User with ID ${user_id} not found` });
      }
      userIdValue = user_id;
    }

    const result = await query(
      `INSERT INTO ble_readings (device_id, sample_id, user_id, recorded_at, sensor_data, raw_payload)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        device_id,
        sampleIdValue,
        userIdValue,
        formatted_recorded_at,
        JSON.stringify(sensor_data),
        raw_payload || null,
      ]
    );

    console.log('Reading saved successfully:', { id: result.insertId });
    return res.status(200).json({ message: 'Reading saved successfully', id: result.insertId });
  } catch (error) {
    console.error('Error in /api/ble-readings:', error.message, error.stack);
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    if (error.message.includes('Database query error')) {
      return res.status(500).json({ message: `Database error: ${error.message}` });
    }
    return res.status(500).json({ message: `Internal server error: ${error.message}` });
  }
}