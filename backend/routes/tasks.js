// routes/tasks.js - Tasks CRUD + search, filter, sort, pagination.
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { query: queryRule } = require('express-validator');
const { ownerParam, handleValidation } = require('../middleware/security');
const { cleanText } = require('../utils/validation');
const { notifyUser } = require('../services/notificationService');
const { checkLimit } = require('../services/planService');

const router = express.Router();
router.use(requireLogin);
router.param('id', ownerParam('Tasks')); // IDOR defence: 400 bad id, 404 missing, 403 someone else's record

const TASK_TYPES = ['Assignment', 'Quiz', 'Exam', 'Project', 'Presentation', 'Lab', 'Other'];
const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
const STATUSES = ['Not Started', 'In Progress', 'Completed'];


// Server-side check of ?filters (bad values -> HTTP 400)
const listRules = [
  queryRule('q').optional().isString().isLength({ max: 100 }).withMessage('Search text is too long.'),
  queryRule('subjectId').optional({ values: 'falsy' }).isInt({ min: 1, max: 2147483647 }).withMessage('Invalid subject.'),
  queryRule('type').optional({ values: 'falsy' }).isIn(TASK_TYPES).withMessage('Invalid task type.'),
  queryRule('difficulty').optional({ values: 'falsy' }).isIn(DIFFICULTIES).withMessage('Invalid difficulty.'),
  queryRule('status').optional({ values: 'falsy' }).isIn([...STATUSES, 'Overdue', 'Pending']).withMessage('Invalid status.'),
  queryRule('sort').optional({ values: 'falsy' }).isIn(['asc', 'desc']).withMessage('Invalid sort.'),
  queryRule('page').optional({ values: 'falsy' }).isInt({ min: 1, max: 100000 }).withMessage('Invalid page.'),
  queryRule('pageSize').optional({ values: 'falsy' }).isInt({ min: 1, max: 50 }).withMessage('Invalid page size.'),
  handleValidation,
];

// The columns every task query returns
const TASK_COLUMNS = `t.TaskID, t.SubjectID, s.SubjectName, s.SubjectCode, t.TaskName, t.TopicName,
  t.TaskType, t.Description, t.DifficultyLevel, t.Deadline, t.EstimatedHours, t.ActualHours,
  t.Status, t.ProgressPercent, t.CompletedAt, t.TaskNotes, t.Source, t.CreatedAt`;

// Check the task form. Returns { error } or { data }
function readTaskBody(body) {
  const deadline = new Date(body.deadline);
  const estimated = Number(body.estimatedHours === '' || body.estimatedHours == null ? 1 : body.estimatedHours);
  const actual = Number(body.actualHours === '' || body.actualHours == null ? 0 : body.actualHours);
  let progress = Number(body.progressPercent === '' || body.progressPercent == null ? 0 : body.progressPercent);
  const taskName = cleanText(body.taskName);
  const status = body.status || 'Not Started';

  const subjectName = cleanText(body.subjectName);
  if (!subjectName || subjectName.length > 100) return { error: 'Please type the subject name (max 100 characters).' };
  if (!taskName || taskName.length > 150) return { error: 'Task name is required (max 150 characters).' };
  if (!TASK_TYPES.includes(body.taskType)) return { error: 'Please choose a valid task type.' };
  if (!DIFFICULTIES.includes(body.difficultyLevel)) return { error: 'Please choose a difficulty level.' };
  if (!STATUSES.includes(status)) return { error: 'Please choose a valid status.' };
  if (isNaN(deadline.getTime())) return { error: 'Please enter a valid deadline date and time.' };
  if (isNaN(estimated) || estimated < 0 || estimated > 999) return { error: 'Estimated hours must be between 0 and 999.' };
  if (isNaN(actual) || actual < 0 || actual > 999) return { error: 'Actual hours must be between 0 and 999.' };
  if (!Number.isInteger(progress) || progress < 0 || progress > 100) return { error: 'Progress must be 0 to 100.' };

  // Business rules: a completed task is always 100%
  if (status === 'Completed') progress = 100;

  return {
    data: {
      subjectName,
      taskName,
      topicName: cleanText(body.topicName),
      taskType: body.taskType,
      description: cleanText(body.description),
      difficulty: body.difficultyLevel,
      deadline,
      estimated,
      actual,
      status,
      progress,
      taskNotes: cleanText(body.taskNotes),
    },
  };
}

// Find the student's subject by name. If it does not exist yet, create it automatically.
async function getSubjectId(subjectName, userId) {
  const found = await query(
    'SELECT SubjectID FROM Subjects WHERE UserID = @userId AND SubjectName = @subjectName',
    { userId, subjectName }
  );
  if (found.recordset.length > 0) return found.recordset[0].SubjectID;

  const limit = await checkLimit(userId, 'subjects');
  if (!limit.ok) return null; // plan limit reached: caller shows the message

  const user = await query('SELECT Semester FROM Users WHERE UserID = @userId', { userId });
  const semester = (user.recordset[0] && user.recordset[0].Semester) || 1;
  const code = 'SUB-' + Date.now().toString().slice(-6);
  const inserted = await query(
    `INSERT INTO Subjects (UserID, SubjectName, SubjectCode, Semester)
     OUTPUT INSERTED.SubjectID VALUES (@userId, @subjectName, @code, @semester)`,
    { userId, subjectName, code, semester }
  );
  return inserted.recordset[0].SubjectID;
}

// subjectName is only used to find the subject, it is not a Tasks column
function omitName(data) {
  const { subjectName, ...rest } = data;
  return rest;
}

// Send the optional "task completed" email (only if the student enabled it)
async function sendCompletionEmail(userId, taskId) {
  const info = await query(
    `SELECT u.UserID, u.Email, t.TaskName, s.SubjectName, p.EmailEnabled, p.CompletionEmailEnabled
     FROM Tasks t
     JOIN Users u ON u.UserID = t.UserID
     JOIN Subjects s ON s.SubjectID = t.SubjectID
     JOIN NotificationPreferences p ON p.UserID = u.UserID
     WHERE t.TaskID = @taskId AND t.UserID = @userId`,
    { taskId, userId }
  );
  const row = info.recordset[0];
  if (!row || !row.EmailEnabled || !row.CompletionEmailEnabled) return;

  await notifyUser({
    user: { UserID: row.UserID, Email: row.Email },
    subject: `Well done! "${row.TaskName}" is completed`,
    body: `You completed "${row.TaskName}" (${row.SubjectName}). Keep going!`,
    messageType: 'Completion',
  });
}

// GET /api/tasks/options -> small list for dropdowns (used by Notes page)
router.get('/options', async (req, res) => {
  const result = await query(
    `SELECT TaskID, SubjectID, TaskName FROM Tasks WHERE UserID = @userId ORDER BY CreatedAt DESC`,
    { userId: req.userId }
  );
  res.json(result.recordset);
});

// GET /api/tasks?q=&subjectId=&type=&difficulty=&status=&sort=asc&page=1&pageSize=10
router.get('/', listRules, async (req, res) => {
  const { q, subjectId, type, difficulty, status } = req.query;
  const sortDirection = req.query.sort === 'desc' ? 'DESC' : 'ASC'; // whitelist: never put user text in ORDER BY
  const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 10, 1), 50);
  const page = Math.max(Number(req.query.page) || 1, 1);

  // Build the WHERE part step by step. Every value is a @parameter.
  let where = 't.UserID = @userId';
  const params = { userId: req.userId };

  if (q) {
    where += ' AND (t.TaskName LIKE @q OR t.TopicName LIKE @q)';
    params.q = '%' + String(q).trim() + '%';
  }
  if (subjectId) {
    where += ' AND t.SubjectID = @subjectId';
    params.subjectId = Number(subjectId);
  }
  if (type) {
    where += ' AND t.TaskType = @type';
    params.type = type;
  }
  if (difficulty) {
    where += ' AND t.DifficultyLevel = @difficulty';
    params.difficulty = difficulty;
  }
  if (status === 'Overdue') {
    where += " AND t.Status <> 'Completed' AND t.Deadline < GETDATE()";
  } else if (status === 'Pending') {
    where += " AND t.Status <> 'Completed'"; // pending = everything not completed yet
  } else if (status) {
    where += ' AND t.Status = @status';
    params.status = status;
  }

  const totalResult = await query(`SELECT COUNT(*) AS Total FROM Tasks t WHERE ${where}`, params);

  const listResult = await query(
    `SELECT ${TASK_COLUMNS}
     FROM Tasks t JOIN Subjects s ON s.SubjectID = t.SubjectID
     WHERE ${where}
     ORDER BY t.Deadline ${sortDirection}, t.TaskID
     OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY`,
    { ...params, offset: (page - 1) * pageSize, pageSize }
  );

  const total = totalResult.recordset[0].Total;
  res.json({ tasks: listResult.recordset, total, page, pageSize, totalPages: Math.max(Math.ceil(total / pageSize), 1) });
});

// GET /api/tasks/:id
router.get('/:id', async (req, res) => {
  const result = await query(
    `SELECT ${TASK_COLUMNS} FROM Tasks t JOIN Subjects s ON s.SubjectID = t.SubjectID
     WHERE t.TaskID = @id AND t.UserID = @userId`,
    { id: Number(req.params.id), userId: req.userId }
  );
  if (result.recordset.length === 0) return res.status(404).json({ message: 'Task not found.' });
  res.json(result.recordset[0]);
});

// POST /api/tasks
router.post('/', async (req, res) => {
  const { error, data } = readTaskBody(req.body);
  if (error) return res.status(400).json({ message: error });

  // SaaS plan limit (Free plan = limited number of tasks)
  const limit = await checkLimit(req.userId, 'tasks');
  if (!limit.ok) return res.status(403).json({ message: limit.message, limitReached: true });
  data.subjectId = await getSubjectId(data.subjectName, req.userId);
  if (!data.subjectId) return res.status(403).json({ message: 'Your plan allows no more subjects. Upgrade on the Plan page.', limitReached: true });

  const completedAt = data.status === 'Completed' ? new Date() : null;
  const inserted = await query(
    `INSERT INTO Tasks (UserID, SubjectID, TaskName, TopicName, TaskType, Description, DifficultyLevel,
                        Deadline, EstimatedHours, ActualHours, Status, ProgressPercent, CompletedAt, TaskNotes)
     OUTPUT INSERTED.TaskID
     VALUES (@userId, @subjectId, @taskName, @topicName, @taskType, @description, @difficulty,
             @deadline, @estimated, @actual, @status, @progress, @completedAt, @taskNotes)`,
    { userId: req.userId, completedAt, ...omitName(data) }
  );
  res.status(201).json({ message: 'Task added.', taskId: inserted.recordset[0].TaskID });
});

// PUT /api/tasks/:id
router.put('/:id', async (req, res) => {
  const id = Number(req.params.id);
  const { error, data } = readTaskBody(req.body);
  if (error) return res.status(400).json({ message: error });
  data.subjectId = await getSubjectId(data.subjectName, req.userId);
  if (!data.subjectId) return res.status(403).json({ message: 'Your plan allows no more subjects. Upgrade on the Plan page.', limitReached: true });

  // Read the old row: we need to know if the deadline or status changed
  const old = await query('SELECT Deadline, Status, CompletedAt FROM Tasks WHERE TaskID = @id AND UserID = @userId', { id, userId: req.userId });
  if (old.recordset.length === 0) return res.status(404).json({ message: 'Task not found.' });
  const before = old.recordset[0];

  // Keep the original completion time if it was already completed
  let completedAt = null;
  if (data.status === 'Completed') completedAt = before.CompletedAt || new Date();

  await query(
    `UPDATE Tasks SET SubjectID = @subjectId, TaskName = @taskName, TopicName = @topicName, TaskType = @taskType,
            Description = @description, DifficultyLevel = @difficulty, Deadline = @deadline,
            EstimatedHours = @estimated, ActualHours = @actual, Status = @status,
            ProgressPercent = @progress, CompletedAt = @completedAt, TaskNotes = @taskNotes
     WHERE TaskID = @id AND UserID = @userId`,
    { id, userId: req.userId, completedAt, ...omitName(data) }
  );

  // New deadline = old reminders no longer apply, so reminders may be sent again
  if (new Date(before.Deadline).getTime() !== data.deadline.getTime()) {
    await query('DELETE FROM EmailNotificationHistory WHERE TaskID = @id', { id });
  }

  if (before.Status !== 'Completed' && data.status === 'Completed') {
    await sendCompletionEmail(req.userId, id);
  }
  res.json({ message: 'Task updated.' });
});

// PUT /api/tasks/:id/complete -> "Mark as completed" button
router.put('/:id/complete', async (req, res) => {
  const id = Number(req.params.id);
  const result = await query(
    `UPDATE Tasks SET Status = 'Completed', ProgressPercent = 100, CompletedAt = GETDATE()
     WHERE TaskID = @id AND UserID = @userId AND Status <> 'Completed'`,
    { id, userId: req.userId }
  );
  if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'Task not found or already completed.' });

  await sendCompletionEmail(req.userId, id);
  res.json({ message: 'Task marked as completed.' });
});

// DELETE /api/tasks/:id
router.delete('/:id', async (req, res) => {
  const id = Number(req.params.id);

  // Remove / unlink the rows that point to this task first (foreign keys)
  const own = await query('SELECT TaskID FROM Tasks WHERE TaskID = @id AND UserID = @userId', { id, userId: req.userId });
  if (own.recordset.length === 0) return res.status(404).json({ message: 'Task not found.' });

  await query('DELETE FROM EmailNotificationHistory WHERE TaskID = @id', { id });
  await query('UPDATE Notes SET TaskID = NULL WHERE TaskID = @id AND UserID = @userId', { id, userId: req.userId });
  await query('DELETE FROM Tasks WHERE TaskID = @id AND UserID = @userId', { id, userId: req.userId });
  res.json({ message: 'Task deleted.' });
});

module.exports = router;
