import { useState } from 'react';
import { useRouter } from 'next/router';

export default function Register() {
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    vu_id: '',
    vu_email: '',
    mobile_number: '',
    city: '',
    username: '',
    password: '',
    confirm_password: '',
    role: 'Student',
    profile_picture: null,
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (formData.password !== formData.confirm_password) {
      setError('Passwords do not match');
      return;
    }

    if (!/^BC[0-9]{9}$/.test(formData.vu_id)) {
      setError('VU ID must be in format BCxxxxxxxxx (e.g., BC123456789)');
      return;
    }

    if (!/^[a-zA-Z0-9_-]{3,50}$/.test(formData.username)) {
      setError('Username must be 3-50 characters, alphanumeric with underscores or hyphens');
      return;
    }

    const data = new FormData();
    Object.keys(formData).forEach((key) => {
      if (key === 'profile_picture' && formData[key]) {
        data.append(key, formData[key]);
      } else if (key !== 'confirm_password') {
        data.append(key, formData[key]);
      }
    });

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        body: data, 
      });
      const result = await res.json();
      if (res.ok) {
        setSuccess(result.message);
        setTimeout(() => router.push('/login'), 3000);
      } else {
        setError(result.message || 'Registration failed');
      }
    } catch (err) {
      console.error('Registration error:', err.message);
      setError('Failed to register: ' + err.message);
    }
  };

  const handleChange = (e) => {
    const { name, value, files } = e.target;
    setFormData({
      ...formData,
      [name]: files ? files[0] : value,
    });
  };

  return (
    <div className="vu-container">
      <div className="vu-header">
        <h1>Mobile Bio Lab Registration</h1>
      </div>

      <div className="vu-card">
        <div className="vu-card-header">
          <h2>Create Your Account</h2>
          <p>Please fill in all fields accurately</p>
        </div>

        {error && <div className="vu-alert error">{error}</div>}
        {success && <div className="vu-alert success">{success}</div>}

        <form onSubmit={handleSubmit} className="vu-form">
          <div className="vu-row">
            <div className="vu-form-group">
              <label>First Name *</label>
              <input type="text" name="first_name" value={formData.first_name} onChange={handleChange} required placeholder="Enter first name" />
            </div>
            <div className="vu-form-group">
              <label>Last Name *</label>
              <input type="text" name="last_name" value={formData.last_name} onChange={handleChange} required placeholder="Enter last name" />
            </div>
          </div>

          <div className="vu-form-group">
            <label>VU ID * <span className="hint">(e.g., BC123456789)</span></label>
            <input type="text" name="vu_id" value={formData.vu_id} onChange={handleChange} required placeholder="BCxxxxxxxxx" pattern="BC[0-9]{9}" />
          </div>

          <div className="vu-form-group">
            <label>VU Email *</label>
            <input type="email" name="vu_email" value={formData.vu_email} onChange={handleChange} required placeholder="yourname@vu.edu.pk" />
          </div>

          <div className="vu-row">
            <div className="vu-form-group">
              <label>Mobile Number *</label>
              <input type="tel" name="mobile_number" value={formData.mobile_number} onChange={handleChange} required placeholder="+92 3xx xxxxxxx" />
            </div>
            <div className="vu-form-group">
              <label>City *</label>
              <input type="text" name="city" value={formData.city} onChange={handleChange} required placeholder="e.g., Lahore" />
            </div>
          </div>

          <div className="vu-form-group">
            <label>Role *</label>
            <select name="role" value={formData.role} onChange={handleChange} required>
              <option value="Student">Student</option>
              <option value="Researcher">Researcher</option>
              <option value="Technician">Technician</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div className="vu-form-group">
            <label>Profile Picture <span className="optional">(Optional)</span></label>
            <input type="file" name="profile_picture" accept="image/*" onChange={handleChange} />
          </div>

          <div className="vu-form-group">
            <label>Username * <span className="hint">(3-50 characters, letters, numbers)</span></label>
            <input type="text" name="username" value={formData.username} onChange={handleChange} required placeholder="e.g., ali_khan123" pattern="[a-zA-Z0-9_-]{3,50}" />
          </div>

          <div className="vu-row">
            <div className="vu-form-group">
              <label>Password *</label>
              <input type="password" name="password" value={formData.password} onChange={handleChange} required placeholder="Create a strong password" />
            </div>
            <div className="vu-form-group">
              <label>Confirm Password *</label>
              <input type="password" name="confirm_password" value={formData.confirm_password} onChange={handleChange} required placeholder="Re-type password" />
            </div>
          </div>

          <button type="submit" className="vu-submit-btn">
            Register Account
          </button>

          <p className="vu-footer-text">
            Already have an account? <a href="/login">Login here</a>
          </p>
        </form>
      </div>

      <style jsx>{`
        .vu-container {
          min-height: 100vh;
          background: linear-gradient(135deg, #0f172a 0%, #263651ff 100%);
          padding: 40px 20px;
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
        }

        .vu-header {
          text-align: center;
          color: white;
          margin-bottom: 30px;
        }

        .vu-header h1 {
          font-size: 2.8rem;
          font-weight: 700;
          margin: 0;
          color: #10b981;
          text-shadow: 0 4px 10px rgba(16,185,129,0.3);
        }

        .subtitle {
          font-size: 1.3rem;
          color: #94a3b8;
          margin-top: 10px;
        }

        .vu-card {
          max-width: 700px;
          margin: 0 auto;
          background: white;
          border-radius: 16px;
          box-shadow: 0 20px 60px rgba(0,0,0,0.3);
          overflow: hidden;
        }

        .vu-card-header {
          background: linear-gradient(135deg, #0d9769ff, #10b981);
          color: white;
          padding: 30px 40px;
          text-align: center;
        }

        .vu-card-header h2 {
          font-size: 2rem;
          margin: 0 0 10px;
          font-weight: 700;
        }

        .vu-card-header p {
          margin: 0;
          opacity: 0.9;
          font-size: 1.1rem;
        }

        .vu-form {
          padding: 40px;
        }

        .vu-row {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 20px;
          margin-bottom: 20px;
        }

        .vu-form-group {
          margin-bottom: 20px;
        }

        .vu-form-group label {
          display: block;
          font-weight: 600;
          color: #1e293b;
          margin-bottom: 8px;
          font-size: 1.05rem;
        }

        .hint {
          font-weight: normal;
          color: #64748b;
          font-size: 0.9rem;
        }

        .optional {
          color: #10b981;
          font-weight: normal;
        }

        .vu-form-group input,
        .vu-form-group select {
          width: 100%;
          padding: 14px 16px;
          border: 2px solid #e2e8f0;
          border-radius: 10px;
          font-size: 1rem;
          transition: all 0.3s ease;
          background: #f8fafc;
        }

        .vu-form-group input:focus,
        .vu-form-group select:focus {
          outline: none;
          border-color: #10b981;
          background: white;
          box-shadow: 0 0 0 4px rgba(16,185,129,0.1);
        }

        .vu-submit-btn {
          width: 100%;
          padding: 16px;
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          border: none;
          border-radius: 12px;
          font-size: 1.3rem;
          font-weight: 700;
          cursor: pointer;
          transition: all 0.3s ease;
          margin-top: 20px;
          box-shadow: 0 10px 30px rgba(16,185,129,0.4);
        }

        .vu-submit-btn:hover {
          transform: translateY(-3px);
          box-shadow: 0 15px 40px rgba(16,185,129,0.5);
        }

        .vu-alert {
          padding: 16px;
          border-radius: 10px;
          margin: 20px 0;
          font-weight: 600;
          text-align: center;
        }

        .vu-alert.error {
          background: #fee2e2;
          color: #b91c1c;
          border: 2px solid #fecaca;
        }

        .vu-alert.success {
          background: #ecfdf5;
          color: #059669;
          border: 2px solid #10b981;
        }

        .vu-footer-text {
          text-align: center;
          margin-top: 30px;
          color: #64748b;
          font-size: 1rem;
        }

        .vu-footer-text a {
          color: #1d4ed8;
          font-weight: 600;
          text-decoration: none;
        }

        .vu-footer-text a:hover {
          text-decoration: underline;
        }

        @media (max-width: 768px) {
          .vu-row {
            grid-template-columns: 1fr;
          }
          .vu-header h1 {
            font-size: 2.2rem;
          }
          .vu-form {
            padding: 30px 20px;
          }
        }
      `}</style>
    </div>
  );
}