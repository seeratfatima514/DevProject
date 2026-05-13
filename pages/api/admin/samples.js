import { query } from '../../../lib/db';
import { verifyToken } from '../../../lib/auth';

const safeParse = (str) => {
  if (!str) return {};
  if (typeof str === 'object') return str;
  try {
    return JSON.parse(str.replace(/\\"/g, '"'));
  } catch (e) {
    console.warn('JSON Parse Failed:', str);
    return {};
  }
};

export default async function handler(req, res) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.split(' ')[1];

  if (!token || !verifyToken(token)) {
    return res.status(401).json({ 
      message: 'Unauthorized - Please login again',
      tip: 'Check your token in localStorage'
    });
  }

  try {
    if (req.method === 'GET') {
      const { sample_type, start_date, end_date } = req.query;

      let sql = `
        SELECT 
          bs.id,
          bs.sample_id,
          bs.sample_type,
          bs.collection_date,
          bs.collection_time,
          bs.geolocation,
          bs.field_conditions,
          bs.notes,
          u.vu_email AS user_email,
          bs.created_at
        FROM biological_samples bs
        JOIN users u ON bs.user_id = u.id
        WHERE 1=1
      `;
      const params = [];

      if (sample_type && sample_type !== 'all') {
        sql += ' AND bs.sample_type = ?';
        params.push(sample_type);
      }
      if (start_date) {
        sql += ' AND bs.collection_date >= ?';
        params.push(start_date);
      }
      if (end_date) {
        sql += ' AND bs.collection_date <= ?';
        params.push(end_date);
      }

      sql += ' ORDER BY bs.collection_date DESC';

      const samples = await query(sql, params);

      const formatted = samples.map(s => ({
        ...s,
        sample_id: s.sample_id || `SAMPLE-${s.id}`,
        conditions: safeParse(s.field_conditions),
        geolocation: safeParse(s.geolocation),
        collected_at: s.collection_date,
      }));

      console.log(`Fetched ${formatted.length} samples`);
      return res.status(200).json(formatted);
    }

    else if (req.method === 'POST') {
      const {
        sample_id, user_email, sample_type, collection_date, collection_time,
        geolocation, field_conditions, notes
      } = req.body;

      if (!sample_id || !user_email || !sample_type || !collection_date || !collection_time) {
        return res.status(400).json({ 
          message: 'Missing required fields',
          required: ['sample_id', 'user_email', 'sample_type', 'collection_date', 'collection_time']
        });
      }

      const [user] = await query('SELECT id FROM users WHERE vu_email = ?', [user_email]);
      if (!user) {
        return res.status(400).json({ message: 'User not found' });
      }

      const insertSql = `
        INSERT INTO biological_samples (
          user_id, sample_id, sample_type, collection_date, collection_time,
          geolocation, field_conditions, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `;

      const result = await query(insertSql, [
        user.id,
        sample_id,
        sample_type,
        collection_date,
        collection_time,
        geolocation ? JSON.stringify(geolocation) : null,
        field_conditions ? JSON.stringify(field_conditions) : null,
        notes || null
      ]);

      const newSample = {
        id: result.insertId,
        sample_id,
        user_email,
        sample_type,
        collection_date,
        collection_time,
        geolocation: geolocation || {},
        conditions: field_conditions || {},
        notes: notes || '',
        created_at: new Date().toISOString()
      };

      console.log('New sample added:', newSample.sample_id);
      return res.status(201).json(newSample);
    }

    else {
      return res.status(405).json({ 
        message: 'Method not allowed',
        allowed: ['GET', 'POST']
      });
    }
  } 
  catch (error) {
    console.error('API Error:', error);
    return res.status(500).json({ 
      message: 'Server error - Check logs',
      error: error.message,
      stack: process.env.NODE_ENV === 'development' ? error.stack : undefined
    });
  }
}