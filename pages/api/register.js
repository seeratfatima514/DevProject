import pool from '../../lib/db';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import fs from 'fs/promises';
import path from 'path';
import formidable from 'formidable';

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const form = formidable({ multiples: false });
  const [fields, files] = await form.parse(req);

  const first_name = fields.first_name?.[0]?.trim();
  const last_name = fields.last_name?.[0]?.trim();
  const vu_id = fields.vu_id?.[0]?.trim();
  const vu_email = fields.vu_email?.[0]?.trim();
  const mobile_number = fields.mobile_number?.[0]?.trim();
  const city = fields.city?.[0]?.trim();
  const password = fields.password?.[0];
  const role = fields.role?.[0]?.trim();
  const profile_picture = files.profile_picture?.[0];
  const username = fields.username?.[0]?.trim();

  if (!first_name || !last_name || !vu_id || !vu_email || !mobile_number || !city || !password || !role || !username) {
    return res.status(400).json({ message: 'Missing required fields' });
  }

  const validRoles = ['Student', 'Researcher', 'Technician', 'Admin'];
  if (!validRoles.includes(role)) {
    return res.status(400).json({ message: 'Invalid role selected' });
  }

  if (!/^BC[0-9]{9}$/.test(vu_id)) {
    return res.status(400).json({ message: 'VU ID must be in format BCxxxxxxxxx (e.g., BC123456789)' });
  }

  if (!/^[a-zA-Z0-9_-]{3,50}$/.test(username)) {
    return res.status(400).json({ message: 'Username must be 3-50 characters, alphanumeric with underscores or hyphens' });
  }

  try {
    const [existing] = await pool.execute(
      'SELECT vu_email, mobile_number, vu_id, username FROM users WHERE vu_email = ? OR mobile_number = ? OR vu_id = ? OR username = ?',
      [vu_email, mobile_number, vu_id, username]
    );
    if (existing.length > 0) {
      if (existing[0].vu_email === vu_email) {
        return res.status(400).json({ message: 'Email already registered' });
      }
      if (existing[0].mobile_number === mobile_number) {
        return res.status(400).json({ message: 'Mobile number already registered' });
      }
      if (existing[0].vu_id === vu_id) {
        return res.status(400).json({ message: 'VU ID already taken' });
      }
      if (existing[0].username === username) {
        return res.status(400).json({ message: 'Username already taken' });
      }
    }

    let profilePicturePath = null;
    if (profile_picture) {
      const uploadDir = path.join(process.cwd(), 'public', 'Uploads');
      await fs.mkdir(uploadDir, { recursive: true });
      const fileExtension = path.extname(profile_picture.originalFilename).toLowerCase();
      if (!['.jpg', '.jpeg', '.png'].includes(fileExtension)) {
        return res.status(400).json({ message: 'Only JPG or PNG images are allowed' });
      }
      const fileName = `profile_${vu_id}${fileExtension}`;
      const filePath = path.join(uploadDir, fileName);
      await fs.rename(profile_picture.filepath, filePath);
      profilePicturePath = `/Uploads/${fileName}`;
    }

    const password_hash = await bcrypt.hash(password, 10);
    const activation_token = uuidv4();

    await pool.execute(
      'INSERT INTO users (first_name, last_name, vu_id, vu_email, mobile_number, role, city, profile_picture, password_hash, activation_token, username) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [first_name, last_name, vu_id, vu_email, mobile_number, role, city, profilePicturePath, password_hash, activation_token, username]
    );

    console.log('New user registered:', { vu_id, vu_email, role, username });

    return res.status(201).json({ message: 'Registration successful. Please check your email for activation link.' });
  } catch (error) {
    console.error('Registration error:', error.message);
    return res.status(500).json({ message: `Failed to register: ${error.message}` });
  }
}

export const config = {
  api: {
    bodyParser: false, 
  },
};