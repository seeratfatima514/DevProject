import React from 'react';
import styles from '../styles/Home.module.css';

const Home = () => {
  return (
    <div className="vu-homepage">
      <header className="vu-header">
        <div className="vu-brand">
          <h1>Mobile Bio Lab Pakistan</h1>
          <p className="vu-tagline"> ABC Laboratories</p>
        </div>
        <div className="vu-top-buttons">
          <a href="/register" className="vu-btn vu-btn-primary">
            Register
          </a>
          <a href="/login" className="vu-btn vu-btn-secondary">
            Login
          </a>
        </div>
      </header>
      <section className="vu-hero">
        <div className="vu-hero-content">
          <h1 className="vu-hero-title">
            Mobile Bio Lab: <span className="highlight">Empowering Biological Research</span>
          </h1>
          <p className="vu-hero-subtitle">
            Access cutting-edge biological experiments on wheels with <strong>ABC Laboratories</strong>. 
            Explore, analyze, and innovate from anywhere.
          </p>
        </div>
        <div className="vu-hero-visual">
          <div className="vu-lab-bus">
            <i className="fas fa-bus"></i>
            <span className="vu-bus-label">Mobile Bio Lab</span>
          </div>
        </div>
      </section>
      <section className="vu-features">
        <div className="vu-container">
          <h2 className="vu-section-title">Why Choose Mobile Bio Lab?</h2>
          <div className="vu-features-grid">
            <div className="vu-feature-card">
              <div className="vu-icon-circle">
                <i className="fas fa-vial"></i>
              </div>
              <h3>Sample Data Entry</h3>
              <p>Record sample details like ID, type, and geolocation with ease.</p>
            </div>
            <div className="vu-feature-card">
              <div className="vu-icon-circle">
                <i className="fas fa-qrcode"></i>
              </div>
              <h3>QR Code Scanning</h3>
              <p>Scan QR codes to auto-populate sample information.</p>
            </div>

            <div className="vu-feature-card">
              <div className="vu-icon-circle">
                <i className="fas fa-bluetooth"></i>
              </div>
              <h3>Real-Time Sensors</h3>
              <p>Connect to BLE devices for live environmental data.</p>
            </div>

            <div className="vu-feature-card">
              <div className="vu-icon-circle">
                <i className="fas fa-chart-line"></i>
              </div>
              <h3>Data Visualization</h3>
              <p>Track trends with interactive charts and graphs.</p>
            </div>

            <div className="vu-feature-card">
              <div className="vu-icon-circle">
                <i className="fas fa-file-pdf"></i>
              </div>
              <h3>Automated Reports</h3>
              <p>Generate and export detailed reports in PDF format.</p>
            </div>

            <div className="vu-feature-card">
              <div className="vu-icon-circle">
                <i className="fas fa-book"></i>
              </div>
              <h3>Experiment Protocols</h3>
              <p>Access step-by-step guides for biological experiments.</p>
            </div>
          </div>
        </div>
      </section>

      <style jsx>{`
        .vu-homepage {
          min-height: 100vh;
          background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%);
          font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
          color: #e2e8f0;
        }
        .vu-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          background: rgba(15, 23, 42, 0.95);
          backdrop-filter: blur(10px);
          padding: 20px 50px;
          border-bottom: 3px solid #10b981;
          position: sticky;
          top: 0;
          z-index: 1000;
        }

        .vu-brand h1 {
          font-size: 2.4rem;
          font-weight: 800;
          color: #10b981;
          margin: 0;
          text-shadow: 0 4px 15px rgba(16,185,129,0.3);
        }

        .vu-tagline {
          font-size: 1.1rem;
          color: #94a3b8;
          margin: 4px 0 0;
          font-weight: 500;
        }

        .vu-top-buttons {
          display: flex;
          gap: 16px;
        }

        .vu-btn {
          padding: 12px 28px;
          font-size: 1.1rem;
          font-weight: 700;
          border-radius: 12px;
          text-decoration: none;
          transition: all 0.4s ease;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }

        .vu-btn-primary {
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          box-shadow: 0 8px 25px rgba(16,185,129,0.4);
        }

        .vu-btn-primary:hover {
          transform: translateY(-3px);
          box-shadow: 0 15px 40px rgba(16,185,129,0.5);
        }

        .vu-btn-secondary {
          background: transparent;
          color: #10b981;
          border: 2.5px solid #10b981;
        }

        .vu-btn-secondary:hover {
          background: #10b981;
          color: white;
          transform: translateY(-3px);
        }
        .vu-hero {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 80px 60px;
          max-width: 1400px;
          margin: 0 auto;
          gap: 50px;
        }

        .vu-hero-content {
          flex: 1;
          max-width: 600px;
        }
        .vu-hero-title {
          font-size: 2.2rem;
          font-weight: 800;
          line-height: 1.2;
          margin: 0 0 24px;
          color: white;
        }

        .highlight {
          color: #10b981;
        }

        .vu-hero-subtitle {
          font-size: 1.3rem;
          line-height: 1.7;
          color: #cbd5e1;
          margin-bottom: 32px;
        }

        .vu-hero-visual {
          flex: 1;
          display: flex;
          justify-content: center;
          align-items: center;
        }

        .vu-lab-bus {
          position: relative;
          font-size: 8rem;
          color: #10b981;
          text-shadow: 0 15px 40px rgba(16,185,129,0.4);
        }

        .vu-lab-bus i {
          filter: drop-shadow(0 10px 30px rgba(0,0,0,0.3));
        }

        .vu-bus-label {
          position: absolute;
          bottom: -40px;
          left: 50%;
          transform: translateX(-50%);
          background: #1e293b;
          color: #10b981;
          padding: 10px 24px;
          border-radius: 50px;
          font-weight: 700;
          font-size: 1.1rem;
          white-space: nowrap;
          box-shadow: 0 8px 25px rgba(0,0,0,0.3);
        }

        .vu-features {
          padding: 100px 40px;
          background: #f8fafc;
        }

        .vu-container {
          max-width: 1200px;
          margin: 0 auto;
        }

        .vu-section-title {
          text-align: center;
          font-size: 2.5rem;
          font-weight: 800;
          color: #0f172a;
          margin-bottom: 60px;
        }

        .vu-features-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
          gap: 30px;
        }

        .vu-feature-card {
          background: white;
          padding: 40px 30px;
          border-radius: 20px;
          text-align: center;
          box-shadow: 0 15px 45px rgba(0,0,0,0.08);
          transition: all 0.4s ease;
          border: 2px solid transparent;
        }

        .vu-feature-card:hover {
          transform: translateY(-12px);
          box-shadow: 0 25px 60px rgba(0,0,0,0.15);
          border-color: #10b981;
        }

        .vu-icon-circle {
          width: 80px;
          height: 80px;
          background: linear-gradient(135deg, #10b981, #059669);
          color: white;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          margin: 0 auto 24px;
          font-size: 2rem;
          box-shadow: 0 10px 30px rgba(16,185,129,0.3);
        }

        .vu-feature-card h3 {
          font-size: 1.5rem;
          font-weight: 700;
          color: #0f172a;
          margin: 0 0 16px;
        }

        .vu-feature-card p {
          color: #64748b;
          line-height: 1.7;
          margin: 0;
        }

        @media (max-width: 992px) {
          .vu-header {
            flex-direction: column;
            gap: 16px;
            padding: 20px 30px;
          }
          .vu-top-buttons {
            order: -1;
          }
        }

        @media (max-width: 600px) {
          .vu-header {
            padding: 15px 20px;
          }
          .vu-brand h1 {
            font-size: 2rem;
          }
          .vu-top-buttons {
            flex-direction: column;
            width: 100%;
          }
          .vu-btn {
            width: 100%;
            text-align: center;
          }
          .vu-hero {
            flex-direction: column;
            text-align: center;
            padding: 60px 20px;
          }
          .vu-hero-title {
            font-size: 2.4rem;
          }
        }
      `}</style>
    </div>
  );
};

export default Home;