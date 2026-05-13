import { useState } from 'react';
import { useRouter } from 'next/router';

export default function Login() {
  const [formData, setFormData] = useState({ username: '', password: '' });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const router = useRouter();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      console.log('Login response:', data);
      if (res.ok) {
        setSuccess(data.message);
        localStorage.setItem('token', data.token);
        localStorage.setItem('role', data.role);
        localStorage.setItem('vu_id', data.vu_id);
        console.log('Stored in localStorage:', { token: data.token, role: data.role, vu_id: data.vu_id });
        setTimeout(() => {
          if (data.role === 'Admin') {
            router.push('/admin/dashboard');
          } else {
            router.push('/dashboard');
          }
        }, 1000);
      } else {
        setError(data.message || 'Login failed');
        console.error('Login error:', data.message);
      }
    } catch (err) {
      console.error('Login fetch error:', err.message);
      setError('Failed to login: ' + err.message);
    }
  };

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  return (
  <div className="vu-login-container">
    <div className="vu-header-section">
      <div className="vu-logo-text">
        <h1>Mobile Bio Lab Login</h1>
      </div>
    </div>
    <div className="vu-login-card">
      <div className="vu-card-inner">
        <div className="vu-card-title">
          <h2>Student / Staff Login</h2>
          <p>Please login to access your dashboard</p>
        </div>

        {error && <div className="vu-alert error">{error}</div>}
        {success && <div className="vu-alert success">{success}</div>}

        <form onSubmit={handleSubmit} className="vu-login-form">
          <div className="vu-form-group">
            <label>Username</label>
            <input
              type="text"
              name="username"
              value={formData.username}
              onChange={handleChange}
              placeholder="Enter your username"
              required
            />
          </div>

          <div className="vu-form-group">
            <label>Password</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          <button type="submit" className="vu-login-btn">
            Login
          </button>

          <div className="vu-links">
            <p>
              Don't have an account? <a href="/register">Register here</a>
            </p>
            <p>
              Forgot password? <a href="/forgot-password">Click here to reset</a>
            </p>
          </div>
        </form>
      </div>
    </div>

    <style jsx>{`
      .vu-login-container {
        min-height: 100vh;
        background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
        padding: 40px 20px;
        font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
      }

      .vu-header-section {
        text-align: center;
        margin-bottom: 40px;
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
        margin-top: 10px;
        font-weight: 500;
      }

      .vu-login-card {
        max-width: 480px;
        margin: 0 auto;
        background: white;
        border-radius: 20px;
        overflow: hidden;
        box-shadow: 0 25px 70px rgba(0,0,0,0.35);
      }

      .vu-card-inner {
        padding: 50px 40px;
      }

      .vu-card-title {
        text-align: center;
        margin-bottom: 35px;
      }

      .vu-card-title h2 {
        font-size: 2.2rem;
        color: #1e293b;
        margin: 0 0 10px;
        font-weight: 700;
      }

      .vu-card-title p {
        color: #64748b;
        font-size: 1.1rem;
        margin: 0;
      }

      .vu-login-form {
        display: flex;
        flex-direction: column;
        gap: 24px;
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

      .vu-login-btn {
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

      .vu-login-btn:hover {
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

      .vu-links {
        text-align: center;
        margin-top: 30px;
        font-size: 1rem;
        color: #64748b;
      }

      .vu-links p {
        margin: 12px 0;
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
          font-size: 2.3rem;
        }
        .vu-card-inner {
          padding: 40px 25px;
        }
        .vu-login-btn {
          font-size: 1.2rem;
          padding: 16px;
        }
      }
    `}</style>
  </div>
);
}