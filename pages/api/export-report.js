import jwt from 'jsonwebtoken';
import { getConnection, query } from '../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const requiredEnvVars = ['MYSQL_HOST', 'MYSQL_USER', 'MYSQL_PASSWORD', 'MYSQL_DATABASE', 'JWT_SECRET'];
  const missingEnvVars = requiredEnvVars.filter(varName => !process.env[varName]);
  if (missingEnvVars.length > 0) {
    console.error('Missing environment variables:', missingEnvVars);
    return res.status(500).json({ message: `Server configuration error: Missing ${missingEnvVars.join(', ')}` });
  }

  try {
    const token = req.headers.authorization?.split('Bearer ')[1];
    if (!token) {
      return res.status(401).json({ message: 'Unauthorized: No token provided' });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ message: 'Unauthorized: Invalid token' });
    }

    const { reportId, fileData, format } = req.body;
    if (!reportId || !fileData || !format) {
      return res.status(400).json({ message: 'Missing required fields: reportId, fileData, format' });
    }

    const validFormats = ['PDF', 'CSV', 'XLSX'];
    if (!validFormats.includes(format)) {
      return res.status(400).json({ message: 'Invalid export format' });
    }

    const connection = await getConnection();

    try {
      const reportRows = await query('SELECT id FROM reports WHERE id = ?', [reportId]);
      if (reportRows.length === 0) {
        return res.status(404).json({ message: 'Report not found' });
      }

      const filePath = `/exports/report_${reportId}_${Date.now()}.${format.toLowerCase()}`;

      const [result] = await connection.execute(
        'INSERT INTO exports (report_id, exported_by, file_path, file_size_bytes, export_format) VALUES (?, ?, ?, ?, ?)',
        [reportId, decoded.userId, filePath, Buffer.byteLength(fileData, 'base64'), format]
      );

      const [adminRows] = await connection.execute(
        'SELECT id FROM users WHERE role = ?',
        ['Admin']
      );
      const adminIds = adminRows.map(row => row.id);

      for (const adminId of adminIds) {
        await connection.execute(
          'INSERT INTO notifications (user_id, type, title, body, data, created_at, is_read) VALUES (?, ?, ?, ?, ?, ?, 0)',
          [
            adminId,
            'report_exported',
            'Report Exported',
            `A report (ID: ${reportId}) was exported in ${format} format by user ${decoded.userId}.`,
            JSON.stringify({ reportId, format, userId: decoded.userId }),
            new Date().toISOString().slice(0, 19).replace('T', ' '),
          ]
        );
      }

      console.log(`Notified ${adminIds.length} admins about exported report: ${reportId}`);

      return res.status(200).json({ message: 'Report exported successfully', exportId: result.insertId });
    } finally {
      connection.release();
    }
  } catch (error) {
    console.error('Export report error:', error.message, error.stack);
    return res.status(500).json({ message: `Failed to export report: ${error.message}` });
  }
}