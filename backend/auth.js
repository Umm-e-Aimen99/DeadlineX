// middleware/auth.js - protects private routes.
// The browser sends:  Authorization: Bearer <token>
// We check the token and save the user's id in req.userId for the route to use.
const jwt = require('jsonwebtoken');

function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;

  if (!token) {
    return res.status(401).json({ message: 'Please log in first.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }) // only accept our own algorithm;
    req.userId = payload.userId; // every query below uses this id -> students only see their own data
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }
}

module.exports = requireLogin;
