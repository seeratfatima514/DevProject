import pool from '../../lib/db';
import jwt from 'jsonwebtoken';
import puppeteer from 'puppeteer';
import { logActivity } from '../../lib/activity';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    console.error(' calm: Invalid method:', req.method);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
  if (!token) {
    console.error('No token provided in Authorization header');
    return res.status(401).json({ message: 'Unauthorized' });
  }

  let connection;
  try {
    connection = await pool.getConnection();

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const isAdmin = decoded.role === 'Admin';
    const { search, city, role } = req.body;

    await logActivity(connection, decoded.userId, 'export_pdf', `User exported PDF report`, {
      isAdmin,
      filters: { search, city, role }
    });

    let query = 'SELECT first_name, last_name, vu_email, city, role, is_verified FROM users WHERE 1=1';
    const params = [];

    if (!isAdmin) {
      query += ' AND id = ?';
      params.push(decoded.id);
    } else {
      if (search) {
        const searchTerm = `%${search.trim().replace(/\s+/g, '%')}%`;
        query += ' AND (vu_email LIKE ? OR first_name LIKE ? OR last_name LIKE ? OR CONCAT(first_name, " ", last_name) LIKE ?)';
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }
      if (city) {
        query += ' AND city = ?';
        params.push(city);
      }
      if (role) {
        query += ' AND role = ?';
        params.push(role);
      }
    }

    const [rows] = await connection.execute(query, params);

    if (rows.length === 0) {
      return res.status(404).json({ message: 'No users found' });
    }

    const tableRows = rows
      .map(row => `
        <tr>
          <td>${row.first_name} ${row.last_name}</td>
          <td>${row.vu_email}</td>
          <td>${row.city}</td>
          <td>${row.role}</td>
          <td>${row.is_verified ? 'Yes' : 'No'}</td>
        </tr>
      `).join('');

    const htmlContent = `
      <html><head><style>
        body { font-family: Arial; margin: 20px; }
        h1 { text-align: center; color: #333; }
        p { text-align: center; color: #555; }
        table { width: 100%; border-collapse: collapse; margin-top: 20px; }
        th, td { border: 1px solid #ccc; padding: 8px; text-align: left; }
        th { background-color: #0066cc; color: white; }
      </style></head><body>
        <h1>MOBILE BIO LAB User Report</h1>
        <p>Generated on ${new Date().toLocaleDateString()}</p>
        <table><thead><tr>
          <th>Name</th><th>VU Email</th><th>City</th><th>Role</th><th>Verified</th>
        </tr></thead><tbody>${tableRows}</tbody></table>
      </body></html>`;

    const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox'] });
    const page = await browser.newPage();
    await page.setContent(htmlContent);
    const pdfBuffer = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '20mm', right: '10mm', bottom: '20mm', left: '10mm' } });
    await browser.close();

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', isAdmin ? 'attachment; filename=user-report.pdf' : 'attachment; filename=profile-report.pdf');
    res.setHeader('Content-Length', pdfBuffer.length);
    res.status(200).send(pdfBuffer);
  } catch (error) {
    console.error('Export PDF error:', error.message, error.stack);
    res.status(500).json({ message: 'Server error', error: error.message });
  } finally {
    if (connection) connection.release();
  }
}