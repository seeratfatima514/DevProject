import { query } from '../../../../lib/db';

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const { token } = req.query;

  try {
    console.log('Fetching shared sample with token:', token);
    const link = await query(
      'SELECT resource_type, resource_id FROM shared_links WHERE token = ? AND (expires_at IS NULL OR expires_at > NOW())',
      [token]
    );
    console.log('Shared link query result:', link);

    if (!link.length) {
      console.log('No valid link found for token:', token);
      return res.status(404).json({ message: 'Invalid or expired link' });
    }

    if (link[0].resource_type === 'Sample') {
      const sample = await query(
        'SELECT sample_id, user_id, collection_date, collection_time, sample_type, geolocation, field_conditions, notes FROM biological_samples WHERE sample_id = ?',
        [link[0].resource_id]
      );
      console.log('Sample query result:', sample);
      if (!sample.length) {
        console.log('No sample found for resource_id:', link[0].resource_id);
        return res.status(404).json({ message: 'Sample not found' });
      }
      return res.status(200).json({ sample: sample[0] });
    }

    console.log('Invalid resource type:', link[0].resource_type);
    return res.status(400).json({ message: 'Invalid resource type' });
  } catch (error) {
    console.error('Fetch shared sample error:', error.message, error.stack);
    return res.status(500).json({ message: 'Internal server error: ' + error.message });
  }
}