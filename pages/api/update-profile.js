import pool from '../../lib/db';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { logActivity } from '../../lib/activity';

const upload = multer({
  dest: 'public/uploads/',
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const filetypes = /jpeg|jpg|png/;
    const extname = filetypes.test(path.extname(file.originalname).toLowerCase());
    const mimetype = filetypes.test(file.mimetype);
    if (extname && mimetype) return cb(null, true);
    cb(new Error('Only JPEG/PNG images are allowed'));
  },
});

export const config = { api: { bodyParser: false } };

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  upload.single('profile_picture')(req, res, async (err) => {
    if (err) {
      console.error('File upload error:', err.message);
      return res.status(400).json({ message: err.message });
    }

    let connection;
    try {
      connection = await pool.getConnection();

      const token = req.headers.authorization?.split(' ')[1];
      if (!token) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(401).json({ message: 'Unauthorized: No token provided' });
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      const {
        username,
        first_name,
        last_name,
        mobile_number,
        city,
        vu_id,
        vu_email,
        role
      } = req.body;

      const profile_picture = req.file ? `/uploads/${req.file.filename}` : null;

      if (!username || !first_name || !last_name || !mobile_number || !city || !vu_id || !vu_email || !role) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(400).json({ message: 'All fields are required' });
      }

      const [existingUser] = await connection.execute(
        'SELECT profile_picture FROM users WHERE id = ? AND vu_id = ?',
        [decoded.userId, decoded.vu_id]
      );

      if (existingUser.length === 0) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(404).json({ message: 'User not found' });
      }

      const [result] = await connection.execute(
        `UPDATE users SET 
          username = ?, 
          first_name = ?, 
          last_name = ?, 
          mobile_number = ?, 
          city = ?, 
          vu_id = ?, 
          vu_email = ?, 
          role = ?, 
          profile_picture = COALESCE(?, profile_picture)
         WHERE id = ? AND vu_id = ?`,
        [
          username,
          first_name,
          last_name,
          mobile_number,
          city,
          vu_id,
          vu_email,
          role,
          profile_picture,
          decoded.userId,
          decoded.vu_id
        ]
      );

      if (result.affectedRows === 0) {
        if (req.file) fs.unlinkSync(req.file.path);
        return res.status(500).json({ message: 'Failed to update profile' });
      }

      if (profile_picture && existingUser[0].profile_picture) {
        const oldPath = path.join(process.cwd(), 'public', existingUser[0].profile_picture);
        if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      }

      await logActivity(connection, decoded.userId, 'update_profile', 'User updated their profile', {
        updated_fields: { username, first_name, last_name, mobile_number, city, vu_id, vu_email, role, has_new_picture: !!profile_picture }
      });

      const [updatedUser] = await connection.execute(
        'SELECT id, username, first_name, last_name, vu_id, vu_email, mobile_number, role, city, profile_picture FROM users WHERE id = ?',
        [decoded.userId]
      );

      return res.status(200).json(updatedUser[0]);

    } catch (error) {
      if (req.file) fs.unlinkSync(req.file.path);
      console.error('Update profile error:', error.message);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ message: 'Username or VU Email already exists' });
      }
      return res.status(500).json({ message: `Internal server error: ${error.message}` });
    } finally {
      if (connection) connection.release();
    }
  });
}