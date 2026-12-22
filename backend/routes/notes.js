// routes/notes.js - Notes CRUD + favorites + read-only sharing links.
const express = require('express');
const crypto = require('crypto');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { query: queryRule } = require('express-validator');
const { ownerParam, handleValidation } = require('../middleware/security');
const { cleanText } = require('../utils/validation');

const { checkLimit } = require('../services/planService');

const router = express.Router();
router.use(requireLogin);
router.param('id', ownerParam('Notes')); // IDOR defence: 400 bad id, 404 missing, 403 someone else's record

// Check the note form. Returns { error } or { data }
async function readNoteBody(body, userId) {
  const title = cleanText(body.title);
  if (!title || title.length > 150) return { error: 'Note title is required (max 150 characters).' };

  const subjectId = body.subjectId ? Number(body.subjectId) : null;
  // Task is now a text box. If the typed text matches one of the student's tasks we also link it.
  const taskLabel = cleanText(body.taskLabel) ? String(body.taskLabel).trim().slice(0, 150) : null;
  let taskId = null;

  // The linked subject/task must belong to this student
  if (subjectId) {
    const r = await query('SELECT 1 AS Ok FROM Subjects WHERE SubjectID = @subjectId AND UserID = @userId', { subjectId, userId });
    if (r.recordset.length === 0) return { error: 'Subject not found.' };
  }
   if (taskLabel) {
    const r = await query('SELECT TOP 1 TaskID FROM Tasks WHERE UserID = @userId AND TaskName = @taskLabel', { userId, taskLabel });
    if (r.recordset.length > 0) taskId = r.recordset[0].TaskID;
  }
  const content = body.content ? String(body.content).slice(0, 20000) : null;
  return { data: { title, subjectId, taskId,taskLabel, content, tags: cleanText(body.tags) ? String(body.tags).trim().slice(0, 200) : null } };
}

const NOTE_SELECT = `
  SELECT n.NoteID, n.Title, n.Content, n.Tags, n.IsFavorite, n.SubjectID, n.TaskID, n.TaskLabel, n.CreatedAt, n.UpdatedAt,
         s.SubjectName, t.TaskName, sh.ShareToken, ISNULL(sh.IsActive, 0) AS IsShared
  FROM Notes n
  LEFT JOIN Subjects s ON s.SubjectID = n.SubjectID
  LEFT JOIN Tasks t ON t.TaskID = n.TaskID
  LEFT JOIN SharedNotes sh ON sh.NoteID = n.NoteID`;

const listRules = [
  queryRule('q').optional().isString().isLength({ max: 100 }).withMessage('Search text is too long.'),
  queryRule('favorite').optional({ values: 'falsy' }).isIn(['0', '1']).withMessage('Invalid filter.'),
  queryRule('page').optional({ values: 'falsy' }).isInt({ min: 1, max: 100000 }).withMessage('Invalid page.'),
  handleValidation,
];

// GET /api/notes?q=&favorite=1&page=1  (recently edited first)
router.get('/', listRules, async (req, res) => {
  const pageSize = 10;
  const page = Math.max(Number(req.query.page) || 1, 1);

  let where = 'n.UserID = @userId';
  const params = { userId: req.userId };
  if (req.query.q) {
    where += ' AND (n.Title LIKE @q OR n.Content LIKE @q OR n.Tags LIKE @q)';
    params.q = '%' + String(req.query.q).trim() + '%';
  }
  if (req.query.favorite === '1') where += ' AND n.IsFavorite = 1';

  const total = await query(`SELECT COUNT(*) AS Total FROM Notes n WHERE ${where}`, params);
  const list = await query(
    `${NOTE_SELECT}
     WHERE ${where}
     ORDER BY n.UpdatedAt DESC, n.NoteID DESC
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    { ...params, offset: (page - 1) * pageSize, pageSize }
  );

  const totalCount = total.recordset[0].Total;
  res.json({ notes: list.recordset, total: totalCount, page, totalPages: Math.max(Math.ceil(totalCount / pageSize), 1) });
});

// POST /api/notes
router.post('/', async (req, res) => {
  const limit = await checkLimit(req.userId, 'notes');
  if (!limit.ok) return res.status(403).json({ message: limit.message, limitReached: true });
  const { error, data } = await readNoteBody(req.body, req.userId);
  if (error) return res.status(400).json({ message: error });

  const inserted = await query(
    `INSERT INTO Notes (UserID, SubjectID, TaskID, TaskLabel, Title, Content, Tags)
 OUTPUT INSERTED.NoteID
 VALUES (@userId, @subjectId, @taskId, @taskLabel, @title, @content, @tags)`,
    { userId: req.userId, ...data }
  );
  res.status(201).json({ message: 'Note created.', noteId: inserted.recordset[0].NoteID });
});

// PUT /api/notes/:id
router.put('/:id', async (req, res) => {
  const { error, data } = await readNoteBody(req.body, req.userId);
  if (error) return res.status(400).json({ message: error });

  const result = await query(
    `UPDATE Notes SET SubjectID = @subjectId, TaskID = @taskId, Title = @title,
                      Content = @content, Tags = @tags, UpdatedAt = GETDATE()
     WHERE NoteID = @id AND UserID = @userId`,
    { id: Number(req.params.id), userId: req.userId, ...data }
  );
  if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'Note not found.' });
  res.json({ message: 'Note saved.' });
});

// PUT /api/notes/:id/favorite -> flip the star on/off
router.put('/:id/favorite', async (req, res) => {
  const result = await query(
   `UPDATE Notes SET SubjectID = @subjectId, TaskID = @taskId, TaskLabel = @taskLabel, Title = @title,
     WHERE NoteID = @id AND UserID = @userId`,
    { id: Number(req.params.id), userId: req.userId }
  );
  if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'Note not found.' });
  res.json({ message: 'Favorite updated.' });
});

// POST /api/notes/:id/share -> create (or re-enable) a read-only link
router.post('/:id/share', async (req, res) => {
  const id = Number(req.params.id);
  const own = await query('SELECT NoteID FROM Notes WHERE NoteID = @id AND UserID = @userId', { id, userId: req.userId });
  if (own.recordset.length === 0) return res.status(404).json({ message: 'Note not found.' });

  const token = crypto.randomBytes(16).toString('hex'); // 32 random characters
  const existing = await query('SELECT ShareID FROM SharedNotes WHERE NoteID = @id', { id });

  if (existing.recordset.length === 0) {
    await query('INSERT INTO SharedNotes (NoteID, ShareToken) VALUES (@id, @token)', { id, token });
  } else {
    // new token each time sharing is turned on, so old links stay dead
    await query('UPDATE SharedNotes SET ShareToken = @token, IsActive = 1 WHERE NoteID = @id', { id, token });
  }
  res.json({ message: 'Sharing enabled.', shareToken: token });
});

// DELETE /api/notes/:id/share -> disable the link
router.delete('/:id/share', async (req, res) => {
  const id = Number(req.params.id);
  const own = await query('SELECT NoteID FROM Notes WHERE NoteID = @id AND UserID = @userId', { id, userId: req.userId });
  if (own.recordset.length === 0) return res.status(404).json({ message: 'Note not found.' });

  await query('UPDATE SharedNotes SET IsActive = 0 WHERE NoteID = @id', { id });
  res.json({ message: 'Sharing disabled. The old link no longer works.' });
});

// DELETE /api/notes/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const own = await query('SELECT NoteID FROM Notes WHERE NoteID = @id AND UserID = @userId', { id, userId: req.userId });
  if (own.recordset.length === 0) return res.status(404).json({ message: 'Note not found.' });

  await query('DELETE FROM SharedNotes WHERE NoteID = @id', { id }); // child row first
  await query('DELETE FROM Notes WHERE NoteID = @id AND UserID = @userId', { id, userId: req.userId });
  res.json({ message: 'Note deleted.' });
});

module.exports = router;
