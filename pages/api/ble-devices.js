import jwt from 'jsonwebtoken';
import { query } from '../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { name, device_identifier, device_type, manufacturer, lab_id } = req.body;
  console.log('Received payload:', { name, device_identifier, device_type, manufacturer, lab_id });
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    console.error('Missing or invalid authorization header');
    return res.status(401).json({ message: 'Authorization token missing or invalid' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded.userId) {
      console.error('Invalid token: userId missing');
      return res.status(401).json({ message: 'Invalid token' });
    }

    if (!name || !device_identifier) {
      console.error('Missing required fields:', { name, device_identifier });
      return res.status(400).json({ message: 'Missing required fields: name and device_identifier are required' });
    }

    const existingDevices = await query(
      'SELECT device_identifier FROM ble_devices WHERE device_identifier = ?',
      [device_identifier]
    );

    if (existingDevices.length > 0) {
      console.warn('Device already registered:', device_identifier);
      return res.status(409).json({ message: 'Device already registered' });
    }

    const result = await query(
      'INSERT INTO ble_devices (name, device_identifier, device_type, manufacturer, lab_id, created_at) VALUES (?, ?, ?, ?, ?, NOW())',
      [
        name,
        device_identifier,
        device_type || null,
        manufacturer || null,
        lab_id || null,
      ]
    );

    console.log('Device registered successfully:', { device_id: result.insertId });
    return res.status(201).json({ message: 'Device registered successfully', device_id: result.insertId });
  } catch (error) {
    console.error('Error registering BLE device:', error.message, error.stack);
    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({ message: 'Invalid or expired token' });
    }
    if (error.message.includes('Database query error')) {
      return res.status(500).json({ message: `Database error: ${error.message}` });
    }
    return res.status(500).json({ message: 'Internal server error' });
  }
}