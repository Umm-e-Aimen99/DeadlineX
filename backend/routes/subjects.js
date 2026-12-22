// routes/subjects.js - Subjects CRUD (Create, Read, Update, Delete).
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { ownerParam } = require('../middleware/security');
const { cleanText } = require('../utils/validation');
const { checkLimit } = require('../services/planService');

const router = express.Router();
router.use(requireLogin);
router.param('id', ownerParam('Subjects')); // IDOR defence: 400 bad id, 404 missing, 403 someone else's record

// Check the form data. Returns { error } or { data }
function readSubjectBody(body) {
  const semester = Number(body.semester);
  const name = cleanText(body.subjectName);
  const code = cleanText(body.subjectCode);

  if (!name || name.length > 100) return { error: 'Subject name is required (max 100 characters).' };
  if (!code || code.length > 20) return { error: 'Subject code is required (max 20 characters).' };
  if (!Number.isInteger(semester) || semester < 1 || semester > 12) {
    return { error: 'Semester must be a number from 1 to 12.' };
  }
  return {
    data: {
      name,
      code,
      semester,
      teacher: cleanText(body.teacherName),
      description: cleanText(body.description),
    },
  };
}

// GET /api/subjects?q=search  -> subjects with task counts
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const result = await query(
    `SELECT s.SubjectID, s.SubjectName, s.SubjectCode, s.Semester, s.TeacherName, s.Description, s.CreatedAt,
            (SELECT COUNT(*) FROM Tasks t WHERE t.SubjectID = s.SubjectID) AS TaskCount,
            (SELECT COUNT(*) FROM Tasks t WHERE t.SubjectID = s.SubjectID AND t.Status = 'Completed') AS CompletedCount,
            s.Source
     FROM Subjects s
     WHERE s.UserID = @userId
       AND (@q = '' OR s.SubjectName LIKE '%' + @q + '%' OR s.SubjectCode LIKE '%' + @q + '%')
     ORDER BY s.SubjectName`,
    { userId: req.userId, q }
  );
  res.json(result.recordset);
});

// GET /api/subjects/:id/tasks -> tasks of one subject
router.get('/:id/tasks', async (req, res) => {
  const result = await query(
    `SELECT t.TaskID, t.TaskName, t.TaskType, t.Deadline, t.Status, t.ProgressPercent, t.DifficultyLevel
     FROM Tasks t
     WHERE t.SubjectID = @id AND t.UserID = @userId
     ORDER BY t.Deadline`,
    { id: Number(req.params.id), userId: req.userId }
  );
  res.json(result.recordset);
});

// POST /api/subjects
router.post('/', async (req, res) => {
  const limit = await checkLimit(req.userId, 'subjects');
  if (!limit.ok) return res.status(403).json({ message: limit.message, limitReached: true });
  const { error, data } = readSubjectBody(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    await query(
      `INSERT INTO Subjects (UserID, SubjectName, SubjectCode, Semester, TeacherName, Description)
       VALUES (@userId, @name, @code, @semester, @teacher, @description)`,
      { userId: req.userId, ...data }
    );
  } catch (err) {
    // 2627 / 2601 = duplicate key (our UNIQUE rule on UserID + SubjectCode)
    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({ message: 'You already have a subject with this code.' });
    }
    throw err;
  }
  res.status(201).json({ message: 'Subject added.' });
});

// PUT /api/subjects/:id
router.put('/:id', async (req, res) => {
  const { error, data } = readSubjectBody(req.body);
  if (error) return res.status(400).json({ message: error });

  try {
    const result = await query(
      `UPDATE Subjects SET SubjectName = @name, SubjectCode = @code, Semester = @semester,
                           TeacherName = @teacher, Description = @description
       WHERE SubjectID = @id AND UserID = @userId`,
      { id: Number(req.params.id), userId: req.userId, ...data }
    );
    if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'Subject not found.' });
  } catch (err) {
    if (err.number === 2627 || err.number === 2601) {
      return res.status(409).json({ message: 'You already have a subject with this code.' });
    }
    throw err;
  }
  res.json({ message: 'Subject updated.' });
});

// DELETE /api/subjects/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);

  // A subject that still has tasks cannot be deleted (protects the student's data)
  const count = await query(
    'SELECT COUNT(*) AS Total FROM Tasks WHERE SubjectID = @id AND UserID = @userId',
    { id, userId: req.userId }
  );
  if (count.recordset[0].Total > 0) {
    return res.status(409).json({ message: 'This subject still has tasks. Delete or move its tasks first.' });
  }

  // Notes linked to this subject stay, but lose the link
  await query('UPDATE Notes SET SubjectID = NULL WHERE SubjectID = @id AND UserID = @userId', { id, userId: req.userId });
  const result = await query('DELETE FROM Subjects WHERE SubjectID = @id AND UserID = @userId', { id, userId: req.userId });
  if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'Subject not found.' });
  res.json({ message: 'Subject deleted.' });
});

module.exports = router;
