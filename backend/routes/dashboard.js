// routes/dashboard.js - all dashboard numbers come from SQL Server aggregation.
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { getDailyCompleted } = require('../services/statsService');

const router = express.Router();
router.use(requireLogin);

// GET /api/dashboard
router.get('/', async (req, res) => {
  const userId = req.userId;

  // One query counts everything (ISNULL -> 0 when the student has no tasks yet)
  const statsResult = await query(
    `SELECT COUNT(*) AS Total,
            ISNULL(SUM(CASE WHEN Status = 'Completed' THEN 1 ELSE 0 END), 0) AS Completed,
            ISNULL(SUM(CASE WHEN Status <> 'Completed' THEN 1 ELSE 0 END), 0) AS Pending,
            ISNULL(SUM(CASE WHEN Status <> 'Completed' AND Deadline < GETDATE() THEN 1 ELSE 0 END), 0) AS Overdue,
            ISNULL(SUM(CASE WHEN Status <> 'Completed' AND CAST(Deadline AS DATE) = CAST(GETDATE() AS DATE) THEN 1 ELSE 0 END), 0) AS DueToday
     FROM Tasks WHERE UserID = @userId`,
    { userId }
  );
  const stats = statsResult.recordset[0];
  // Completion % = Completed / Total x 100
  const completionPercent = stats.Total === 0 ? 0 : Math.round((stats.Completed * 100) / stats.Total);

  // Next 5 deadlines that are still in the future
  const upcoming = await query(
    `SELECT TOP 5 t.TaskID, t.TaskName, t.TaskType, t.Deadline, s.SubjectName
     FROM Tasks t JOIN Subjects s ON s.SubjectID = t.SubjectID
     WHERE t.UserID = @userId AND t.Status <> 'Completed' AND t.Deadline >= GETDATE()
     ORDER BY t.Deadline`,
    { userId }
  );

  const daily = await getDailyCompleted(userId);

  res.json({
    stats: {
      total: stats.Total,
      completed: stats.Completed,
      pending: stats.Pending,
      overdue: stats.Overdue,
      dueToday: stats.DueToday,
      completionPercent,
    },
    upcoming: upcoming.recordset,
    daily,
  });
});

module.exports = router;
