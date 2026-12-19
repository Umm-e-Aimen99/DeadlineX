// routes/shared.js - PUBLIC route (no login) to open a shared note by its secret token.
// Only notes with an ACTIVE share row can be read. Everything else stays private.
const express = require('express');
const { query } = require('../db');

const router = express.Router();

// GET /api/shared/:token
router.get('/:token', async (req, res) => {
  const result = await query(
    `SELECT n.Title, n.Content, n.Tags, n.UpdatedAt, u.FullName AS AuthorName
     FROM SharedNotes sh
     JOIN Notes n ON n.NoteID = sh.NoteID
     JOIN Users u ON u.UserID = n.UserID
     WHERE sh.ShareToken = @token AND sh.IsActive = 1`,
    { token: String(req.params.token).slice(0, 64) }
  );
  if (result.recordset.length === 0) {
    return res.status(404).json({ message: 'This note is not shared (or sharing was turned off).' });
  }
  res.json(result.recordset[0]);
});

module.exports = router;
