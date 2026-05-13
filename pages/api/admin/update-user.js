import multer from 'multer';
import pool from '../../../lib/db';
import { verifyToken } from '../../../lib/auth';

const upload = multer({
  storage: multer.diskStorage({
    destination: './public/uploads/profile-pictures/',
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
      cb(null, `${uniqueSuffix}-${file.originalname}`);
    },
  }),
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG and PNG are allowed.'));
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const config = {
  api: {
    bodyParser: false,
  },
};

const runMiddleware = (req, res, fn) => {
  return new Promise((resolve, reject) => {
    fn(req, res, (result) => {
      if (result instanceof Error) {
        return reject(result);
      }
      return resolve(result);
    });
  });
};

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: `Method ${req.method} Not Allowed` });
  }

  const token = req.headers.authorization?.split('Bearer ')[1];
  if (!token) {
    return res.status(401).json({ message: 'Unauthorized' });
  }

  let decoded;
  try {
    decoded = await verifyToken(token);
    if (!decoded || decoded.role !== 'Admin') {
      return res.status(403).json({ message: 'Forbidden' });
    }
  } catch (err) {
    return res.status(401).json({ message: 'Invalid token' });
  }

  let connection;
  try {
    await runMiddleware(req, res, upload.single('profile_picture'));

    const { userId, first_name, last_name, username, vu_email, mobile_number, role, city } = req.body;
    const parsedUserId = parseInt(userId);

    if (!userId || isNaN(parsedUserId)) {
      return res.status(400).json({ message: 'Valid User ID is required' });
    }

    if (!username || !vu_email) {
      return res.status(400).json({ message: 'Username and email are required' });
    }

    connection = await pool.getConnection();

    const [existing] = await connection.execute(
      `SELECT id FROM users WHERE (username = ? OR vu_email = ?) AND id != ?`,
      [username, vu_email, parsedUserId]
    );
    if (existing.length > 0) {
      return res.status(400).json({ message: 'Username or email already in use' });
    }

    const updates = {};
    if (first_name) updates.first_name = first_name;
    if (last_name) updates.last_name = last_name;
    if (username) updates.username = username;
    if (vu_email) updates.vu_email = vu_email;
    if (mobile_number) updates.mobile_number = mobile_number;
    if (role && ['Student', 'Researcher', 'Technician', 'Admin'].includes(role)) updates.role = role;
    if (city) updates.city = city;
    if (req.file) updates.profile_picture = `/uploads/profile-pictures/${req.file.filename}`;

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields provided for update' });
    }

    const fields = Object.keys(updates).map(key => `${key} = ?`).join(', ');
    const values = Object.values(updates);
    values.push(parsedUserId);

    await connection.execute(`UPDATE users SET ${fields} WHERE id = ?`, values);

    await connection.execute(
      `INSERT INTO admin_logs (admin_user_id, action, target_table, target_id, details, created_at) 
       VALUES (?, ?, ?, ?, ?, NOW())`,
      [
        decoded.userId,
        'Edit user',
        'users',
        parsedUserId,
        JSON.stringify({ updatedFields: Object.keys(updates) })
      ]
    );

    try {
      await connection.execute(
        `INSERT INTO notifications 
         (user_id, title, message, type, is_read, created_at) 
         VALUES (?, ?, ?, ?, 0, NOW())`,
        [
          parsedUserId,
          'Profile Updated',
          'An admin has updated your profile information.',
          'info'
        ]
      );
    } catch (notifyErr) {
      console.warn('Notification insert failed (non-critical):', notifyErr.message);
    }

    return res.status(200).json({ message: 'User updated successfully' });

  } catch (error) {
    console.error('Update user error:', error);
    return res.status(500).json({ 
      message: 'Server error', 
      error: error.message 
    });
  } finally {
    if (connection) connection.release();
  }
}