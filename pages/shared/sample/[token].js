import { useRouter } from 'next/router';
import { useState, useEffect } from 'react';

export default function SharedSample() {
  const router = useRouter();
  const { token } = router.query;
  const [sample, setSample] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;

    const fetchSharedSample = async () => {
      try {
        console.log('Fetching sample for token:', token);
        const res = await fetch(`/api/shared/sample/${token}`);
        const text = await res.text();
        console.log('API raw response:', text);
        if (!res.ok) {
          let json;
          try {
            json = JSON.parse(text);
          } catch (e) {
            throw new Error(`HTTP error ${res.status}: Non-JSON response received`);
          }
          throw new Error(json.message || `HTTP error ${res.status}`);
        }
        const data = JSON.parse(text);
        console.log('API parsed data:', data);
        if (!data.sample) {
          throw new Error('No sample data returned');
        }
        const sampleData = {
          ...data.sample,
          geolocation: data.sample.geolocation ? JSON.parse(data.sample.geolocation) : null,
          field_conditions: data.sample.field_conditions ? JSON.parse(data.sample.field_conditions) : null,
        };
        setSample(sampleData);
      } catch (err) {
        console.error('Fetch shared sample error:', err.message);
        setError(err.message);
      }
    };

    fetchSharedSample();
  }, [token]);

  if (error) {
    return (
      <div className="container">
        <p className="error-message">{error}</p>
      </div>
    );
  }

  if (!sample) {
    return (
      <div className="container">
        <p>Loading...</p>
      </div>
    );
  }

  return (
    <div className="container">
      <h1 className="title">Shared Sample Details</h1>
      <div className="card">
        <h2>Sample ID: {sample.sample_id || 'N/A'}</h2>
        <p><strong>Collection Date:</strong> {sample.collection_date ? new Date(sample.collection_date).toLocaleDateString() : 'N/A'}</p>
        <p><strong>Collection Time:</strong> {sample.collection_time || 'N/A'}</p>
        <p><strong>Sample Type:</strong> {sample.sample_type || 'N/A'}</p>
        <p>
          <strong>Geolocation:</strong> {sample.geolocation ? `Latitude: ${sample.geolocation.latitude || 'N/A'}, Longitude: ${sample.geolocation.longitude || 'N/A'}` : 'N/A'}
        </p>
        <p>
          <strong>Field Conditions:</strong> {sample.field_conditions ? `pH: ${sample.field_conditions.pH || 'N/A'}, Temperature: ${sample.field_conditions.temperature || 'N/A'}` : 'N/A'}
        </p>
        <p><strong>Notes:</strong> {sample.notes || 'N/A'}</p>
      </div>

      <style jsx>{`
        .container {
          max-width: 800px;
          margin: 40px auto;
          padding: 32px;
          background: #ffffff;
          border-radius: 12px;
          box-shadow: 0 4px 16px rgba(0, 0, 0, 0.1);
          font-family: 'Inter', sans-serif;
        }
        .title {
          font-size: 1.8rem;
          font-weight: 700;
          color: #1e3a8a;
          margin-bottom: 24px;
          text-align: center;
        }
        .card {
          background: #ffffff;
          padding: 24px;
          border-radius: 12px;
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
        }
        .error-message {
          color: #dc2626;
          font-size: 1rem;
          text-align: center;
        }
        p {
          margin: 8px 0;
          font-size: 1rem;
          color: #1f2937;
        }
      `}</style>
    </div>
  );
}