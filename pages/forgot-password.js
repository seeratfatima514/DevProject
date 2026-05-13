import { useState } from 'react';
import { useRouter } from 'next/router';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vu_email: email }),
      });
      const data = await res.json();
      if (res.ok) {
        setSuccess(data.message);
        setTimeout(() => router.push('/login'), 3000);
      } else {
        setError(data.message || 'Failed to send reset link');
      }
    } catch (err) {
      console.error('Forgot password error:', err.message);
      setError('Failed to send reset link: ' + err.message);
    }
  };

  return (
  <div className="vu-forgot-container">
    <div className="vu-header-section">
      <div className="vu-logo-text">
        <h1>Mobile Bio Lab Pakistan</h1>
        <p className="vu-subtitle">Password Recovery Portal</p>
      </div>
    </div>

    <div className="vu-forgot-card">
      <div className="vu-card-inner">
        <div className="vu-card-title">
          <h2>Recover Your Account</h2>
          <p>Enter your VU email to receive password reset instructions</p>
        </div>

        {error && <div className="vu-alert error">{error}</div>}
        {success && <div className="vu-alert success">{success}</div>}

        <form onSubmit={handleSubmit} className="vu-forgot-form">
          <div className="vu-form-group">
            <label>VU Email Address *</label>
            <input
              type="email"
              name="vu_email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g., student@vu.edu.pk"
              required
            />
            <small className="vu-hint">We'll send a reset link to this email</small>
          </div>

          <button type="submit" className="vu-submit-btn">
            Send Reset Link
          </button>

          <div className="vu-back-link">
            <p>
              Remembered your password? <a href="/login">Back to Login</a>
            </p>
          </div>
        </form>
      </div>
    </div>
    <style jsx>{`
      .vu-forgot-container {
        min-height: 100vh;
        background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
        padding: 50px 20px;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      }

      .vu-header-section {
        text-align: center;
        margin-bottom: 45px;
      }

      .vu-logo-text h1 {
        font-size: 3rem;
        font-weight: 800;
        color: #10b981;
        margin: 0;
        text-shadow: 0 4px 15px rgba(16,185,129,0.3);
        letter-spacing: 1px;
      }

      .vu-subtitle {
        color: #94a3b8;
        font-size: 1.4rem;
        margin-top: 12px;
        font-weight: 500;
      }

      .vu-forgot-card {
        max-width: 500px;
        margin: 0 auto;
        background: white;
        border-radius: 20px;
        overflow: hidden;
        box-shadow: 0 25px 70px rgba(0,0,0,0.35);
      }

      .vu-card-inner {
        padding: 50px 45px;
      }

      .vu-card-title {
        text-align: center;
        margin-bottom: 35px;
      }

      .vu-card-title h2 {
        font-size: 2.2rem;
        color: #1e293b;
        margin: 0 0 12px;
        font-weight: 700;
      }

      .vu-card-title p {
        color: #64748b;
        font-size: 1.1rem;
        margin: 0;
        line-height: 1.6;
      }

      .vu-forgot-form {
        display: flex;
        flex-direction: column;
        gap: 24px;
      }

      .vu-form-group {
        position: relative;
      }

      .vu-form-group label {
        display: block;
        font-weight: 600;
        color: #1e293b;
        margin-bottom: 10px;
        font-size: 1.05rem;
      }

      .vu-form-group input {
        width: 100%;
        padding: 16px 18px;
        border: 2px solid #e2e8f0;
        border-radius: 12px;
        font-size: 1.1rem;
        background: #f8fafc;
        transition: all 0.3s ease;
      }

      .vu-form-group input:focus {
        outline: none;
        border-color: #10b981;
        background: white;
        box-shadow: 0 0 0 5px rgba(16,185,129,0.15);
      }

      .vu-hint {
        color: #64748b;
        font-size: 0.9rem;
        margin-top: 8px;
        display: block;
      }

      .vu-submit-btn {
        width: 100%;
        padding: 18px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: white;
        border: none;
        border-radius: 14px;
        font-size: 1.3rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.4s ease;
        margin-top: 10px;
        box-shadow: 0 12px 35px rgba(16,185,129,0.4);
      }

      .vu-submit-btn:hover {
        transform: translateY(-4px);
        box-shadow: 0 20px 50px rgba(16,185,129,0.5);
      }

      .vu-alert {
        padding: 16px;
        border-radius: 12px;
        text-align: center;
        font-weight: 600;
        margin-bottom: 20px;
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

      .vu-back-link {
        text-align: center;
        margin-top: 30px;
      }

      .vu-back-link p {
        margin: 0;
        color: #64748b;
        font-size: 1rem;
      }

      .vu-back-link a {
        color: #1d4ed8;
        font-weight: 600;
        text-decoration: none;
      }

      .vu-back-link a:hover {
        text-decoration: underline;
      }

      @media (max-width: 480px) {
        .vu-logo-text h1 {
          font-size: 2.3rem;
        }
        .vu-card-inner {
          padding: 40px 25px;
        }
        .vu-submit-btn {
          font-size: 1.2rem;
          padding: 16px;
        }
      }
    `}</style>
  </div>
);
}