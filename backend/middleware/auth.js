// middleware/auth.js - protects private routes.
// The browser sends:  Authorization: Bearer <token>
// Missing, malformed, tampered or expired token -> HTTP 401 BEFORE any route code runs.
const jwt = require('jsonwebtoken');

function requireLogin(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;

  if (!token) {
    return res.status(401).json({ message: 'Please log in first.' });
  }

  let payload;
  try {
    // algorithms: only accept tokens signed with our own algorithm (blocks the "alg: none" trick)
    payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch (err) {
    return res.status(401).json({ message: 'Your session has expired. Please log in again.' });
  }
  if (!payload || !Number.isInteger(payload.userId)) {
    return res.status(401).json({ message: 'Invalid token.' });
  }

  // ID-tampering defence: a client must never act for another user by sending a different userId.
  const claimed = [req.body && req.body.userId, req.query && req.query.userId].filter((v) => v !== undefined);
  if (claimed.some((v) => String(v) !== String(payload.userId))) {
    return res.status(403).json({ message: 'Forbidden: you cannot act for another user.' });
  }

  req.userId = payload.userId; // every query uses this id -> students only see their own data
  next();
}

module.exports = requireLogin;
