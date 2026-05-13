import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';

export default function ResetPassword() {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    if (router.isReady) {
      const { token } = router.query;
      if (token) {
        setToken(token);
      } else {
        setError('No reset token found in URL.');
      }
    }
  }, [router.isReady, router.query]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      setLoading(false);
      return;
    }

    if (!token) {
      setError('Invalid or missing token.');
      setLoading(false);
      return;
    }

    try {
      const res = await fetch('/api/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess('Password reset successful! Redirecting to login...');
        setTimeout(() => router.push('/login'), 3000);
      } else {
        setError(data.message || 'Failed to reset password.');
      }
    } catch (err) {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
  <div className="vu-reset-container">
    <div className="vu-header-section">
      <div className="vu-logo-text">
        <h1>Mobile Bio Lab Pakistan</h1>
        <p className="vu-subtitle">Password Reset Portal</p>
      </div>
    </div>

    <div className="vu-reset-card">
      <div className="vu-card-inner">
        <div className="vu-card-title">
          <h2>Reset Your Password</h2>
          <p>Enter a new secure password for your account</p>
        </div>

        {error && <div className="vu-alert error">{error}</div>}
        {success && <div className="vu-alert success">{success}</div>}

        <form onSubmit={handleSubmit} className="vu-reset-form">
          <div className="vu-form-group">
            <label>New Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
              required
            />
          </div>

          <div className="vu-form-group">
            <label>Confirm New Password</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              required
            />
          </div>

          <button type="submit" className="vu-reset-btn" disabled={loading}>
            {loading ? 'Resetting Password...' : 'Reset Password'}
          </button>

          <div className="vu-links">
            <p>
              Remembered your password? <a href="/login">Back to Login</a>
            </p>
          </div>
        </form>
      </div>
    </div>

    <style jsx>{`
      .vu-reset-container {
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
        letter-spacing: 1.2px;
      }

      .vu-subtitle {
        color: #94a3b8;
        font-size: 1.4rem;
        margin-top: 12px;
        font-weight: 500;
      }

      .vu-reset-card {
        max-width: 500px;
        margin: 0 auto;
        background: white;
        border-radius: 22px;
        overflow: hidden;
        box-shadow: 0 30px 80px rgba(0,0,0,0.38);
      }

      .vu-card-inner {
        padding: 55px 45px;
      }

      .vu-card-title {
        text-align: center;
        margin-bottom: 40px;
      }

      .vu-card-title h2 {
        font-size: 2.3rem;
        color: #1e293b;
        margin: 0 0 12px;
        font-weight: 700;
      }

      .vu-card-title p {
        color: #64748b;
        font-size: 1.15rem;
        margin: 0;
      }

      .vu-reset-form {
        display: flex;
        flex-direction: column;
        gap: 28px;
      }

      .vu-form-group label {
        display: block;
        font-weight: 600;
        color: #1e293b;
        margin-bottom: 12px;
        font-size: 1.1rem;
      }

      .vu-form-group input {
        width: 100%;
        padding: 18px 20px;
        border: 2.5px solid #e2e8f0;
        border-radius: 14px;
        font-size: 1.15rem;
        background: #f8fafc;
        transition: all 0.35s ease;
      }

      .vu-form-group input:focus {
        outline: none;
        border-color: #10b981;
        background: white;
        box-shadow: 0 0 0 6px rgba(16,185,129,0.18);
      }

      .vu-reset-btn {
        width: 100%;
        padding: 18px;
        background: linear-gradient(135deg, #10b981, #059669);
        color: white;
        border: none;
        border-radius: 16px;
        font-size: 1.35rem;
        font-weight: 700;
        cursor: pointer;
        transition: all 0.4s ease;
        margin-top: 15px;
        box-shadow: 0 14px 40px rgba(16,185,129,0.45);
      }

      .vu-reset-btn:hover:not(:disabled) {
        transform: translateY(-5px);
        box-shadow: 0 22px 55px rgba(16,185,129,0.55);
      }

      .vu-reset-btn:disabled {
        background: #9ca3af;
        cursor: not-allowed;
        transform: none;
        box-shadow: 0 8px 20px rgba(156,163,175,0.3);
      }

      .vu-alert {
        padding: 18px;
        border-radius: 14px;
        text-align: center;
        font-weight: 600;
        margin-bottom: 25px;
        font-size: 1.05rem;
      }

      .vu-alert.error {
        background: #fee2e2;
        color: #b91c1c;
        border: 2.5px solid #fecaca;
      }

      .vu-alert.success {
        background: #ecfdf5;
        color: #059669;
        border: 2.5px solid #10b981;
      }

      .vu-links {
        text-align: center;
        margin-top: 35px;
        font-size: 1.05rem;
        color: #64748b;
      }

      .vu-links p {
        margin: 14px 0;
      }

      .vu-links a {
        color: #1d4ed8;
        font-weight: 600;
        text-decoration: none;
      }

      .vu-links a:hover {
        text-decoration: underline;
      }

      @media (max-width: 480px) {
        .vu-logo-text h1 {
          font-size: 2.4rem;
        }
        .vu-card-inner {
          padding: 45px 30px;
        }
        .vu-reset-btn {
          font-size: 1.25rem;
          padding: 16px;
        }
      }
    `}</style>
  </div>
);
}