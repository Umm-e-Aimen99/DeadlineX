// routes/messages.js - inbox. Deleting is a SOFT delete (IsDeleted = 1):
// the row stays in SQL Server but is hidden from the student.
// NOTE: deleting here does NOT remove an email already delivered to the student's email account.
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { ownerParam } = require('../middleware/security');

const router = express.Router();
router.use(requireLogin);
router.param('id', ownerParam('Messages')); // IDOR defence: 400 bad id, 404 missing, 403 someone else's record

// GET /api/messages?filter=all|unread|read|announcements&q=text
router.get('/', async (req, res) => {
  const { filter, q } = req.query;

  let where = 'UserID = @userId AND IsDeleted = 0';
  const params = { userId: req.userId };

  if (filter === 'unread') where += ' AND IsRead = 0';
  if (filter === 'read') where += ' AND IsRead = 1';
  if (filter === 'announcements') where += " AND MessageType = 'Announcement'";
  if (q) {
    where += ' AND (Subject LIKE @q OR MessageBody LIKE @q)';
    params.q = '%' + String(q).trim() + '%';
  }

  const result = await query(
    `SELECT TOP 200 MessageID, Subject, MessageBody, MessageType, IsRead, SentAt, EmailStatus
     FROM Messages WHERE ${where} ORDER BY SentAt DESC, MessageID DESC`,
    params
  );
  res.json(result.recordset);
});

// GET /api/messages/unread-count -> number shown in the sidebar
router.get('/unread-count', async (req, res) => {
  const result = await query(
    'SELECT COUNT(*) AS Total FROM Messages WHERE UserID = @userId AND IsDeleted = 0 AND IsRead = 0',
    { userId: req.userId }
  );
  res.json({ unread: result.recordset[0].Total });
});

// PUT /api/messages/read-all
router.put('/read-all', async (req, res) => {
  await query('UPDATE Messages SET IsRead = 1 WHERE UserID = @userId AND IsDeleted = 0', { userId: req.userId });
  res.json({ message: 'All messages marked as read.' });
});

// PUT /api/messages/:id/read
router.put('/:id/read', async (req, res) => {
  await query('UPDATE Messages SET IsRead = 1 WHERE MessageID = @id AND UserID = @userId', {
    id: Number(req.params.id),
    userId: req.userId,
  });
  res.json({ message: 'Marked as read.' });
});

// POST /api/messages/delete-many  body: { ids: [1,2,3] }
router.post('/delete-many', async (req, res) => {
  const ids = Array.isArray(req.body.ids) ? req.body.ids.map(Number).filter(Number.isInteger) : [];
  if (ids.length === 0) return res.status(400).json({ message: 'Select at least one message.' });

  // Build  IN (@id0, @id1, ...)  - still fully parameterized
  const params = { userId: req.userId };
  const names = ids.map((id, i) => {
    params['id' + i] = id;
    return '@id' + i;
  });
  const result = await query(
    `UPDATE Messages SET IsDeleted = 1 WHERE UserID = @userId AND MessageID IN (${names.join(',')})`,
    params
  );
  res.json({ message: `${result.rowsAffected[0]} message(s) removed from your DeadlineX inbox.` });
});

// DELETE /api/messages -> delete ALL (soft)
router.delete('/', async (req, res) => {
  const result = await query('UPDATE Messages SET IsDeleted = 1 WHERE UserID = @userId AND IsDeleted = 0', { userId: req.userId });
  res.json({ message: `${result.rowsAffected[0]} message(s) removed from your DeadlineX inbox.` });
});

// DELETE /api/messages/:id
router.delete('/:id', async (req, res) => {
  const result = await query('UPDATE Messages SET IsDeleted = 1 WHERE MessageID = @id AND UserID = @userId', {
    id: Number(req.params.id),
    userId: req.userId,
  });
  if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'Message not found.' });
  res.json({ message: 'Message removed from your DeadlineX inbox.' });
});

module.exports = router;
