import jwt from 'jsonwebtoken';

export function adminOnly(req, res) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) {
    console.error('No token provided');
    res.setHeader('Content-Type', 'application/json');
    return false;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (decoded.role !== 'Admin') {
      console.error('User is not an admin:', decoded.role);
      res.setHeader('Content-Type', 'application/json');
      return false;
    }
    return decoded;
  } catch (error) {
    console.error('Token verification error:', error.message);
    res.setHeader('Content-Type', 'application/json');
    return false;
  }
}