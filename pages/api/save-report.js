import { getConnection } from '../../lib/db';
import jwt from 'jsonwebtoken';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ message: 'No authentication token provided' });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }

  const { chartType, filterType, dateRange, chartData } = req.body;
  if (!chartType || !['line', 'bar', 'pie'].includes(chartType)) {
    return res.status(400).json({ message: 'Invalid or missing chart type' });
  }

  const connection = await getConnection();
  try {
    await connection.beginTransaction();

    const reportType = chartType === 'pie' ? 'SampleSummary' : 'TimeSeries';
    const parameters = { chartType, filterType, dateRange };
    const [reportResult] = await connection.query(
      'INSERT INTO reports (created_by, title, description, report_type, parameters, analysis_results) VALUES (?, ?, ?, ?, ?, ?)',
      [
        decoded.userId,
        `${chartType.charAt(0).toUpperCase() + chartType.slice(1)} Chart Report`,
        `Visualization of biological data (${filterType}) from ${dateRange.start || 'N/A'} to ${dateRange.end || 'N/A'}`,
        reportType,
        JSON.stringify(parameters),
        JSON.stringify(chartData),
      ]
    );

    const reportId = reportResult.insertId;

    await connection.query(
      'INSERT INTO report_charts (report_id, chart_type, chart_meta) VALUES (?, ?, ?)',
      [reportId, chartType, JSON.stringify(chartData)]
    );

    await connection.commit();
    return res.status(200).json({ message: 'Report and chart saved successfully', reportId });
  } catch (err) {
    await connection.rollback();
    console.error('Save report error:', err.message);
    return res.status(500).json({ message: 'Failed to save report: ' + err.message });
  } finally {
    connection.release();
  }
}