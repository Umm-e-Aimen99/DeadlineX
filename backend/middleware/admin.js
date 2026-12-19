// middleware/admin.js - allows only users whose Role is 'Admin'. Use AFTER requireLogin.
const { query } = require('../db');

async function requireAdmin(req, res, next) {
  const r = await query('SELECT Role FROM Users WHERE UserID = @userId', { userId: req.userId });
  if (!r.recordset[0] || r.recordset[0].Role !== 'Admin') {
    return res.status(403).json({ message: 'Admins only.' });
  }
  next();
}

module.exports = requireAdmin;
