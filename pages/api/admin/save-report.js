import { query } from '../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    return res.status(401).json({ error: 'Login required' });
  }

  try {
    const {
      title,
      description = 'Generated from dashboard',
      chartType,
      filterType,
      dateRange,
      chartData,
      parameters,
      analysis_results
    } = req.body;

    const reportResult = await query(
      `INSERT INTO reports 
       (created_by, title, description, report_type, parameters, analysis_results)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [1, title, description, 'SampleSummary', JSON.stringify(parameters), analysis_results]
    );

    const reportId = reportResult.insertId;

    await query(
      `INSERT INTO report_charts (report_id, chart_type, chart_meta)
       VALUES (?, ?, ?)`,
      [reportId, chartType, JSON.stringify({ filterType, dateRange, chartData })]
    );

    res.status(200).json({
      success: true,
      id: reportId,
      message: 'Report saved to database!'
    });

  } catch (error) {
    console.error('Save Report Failed:', error);
    res.status(500).json({
      error: 'Failed to save report',
      details: error.message
    });
  }
}