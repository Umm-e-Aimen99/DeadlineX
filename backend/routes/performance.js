// routes/performance.js - report numbers calculated from the real Tasks table.
// Nothing is stored twice: every figure is computed with SQL (COUNT, SUM, AVG, GROUP BY).
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { getDailyCompleted } = require('../services/statsService');

const router = express.Router();
router.use(requireLogin);

// GET /api/performance
router.get('/', async (req, res) => {
  const userId = req.userId;

  // 1. Overall completion = Completed / Total x 100
  const overall = await query(
    `SELECT COUNT(*) AS Total,
            ISNULL(SUM(CASE WHEN Status = 'Completed' THEN 1 ELSE 0 END), 0) AS Completed
     FROM Tasks WHERE UserID = @userId`,
    { userId }
  );
  const total = overall.recordset[0].Total;
  const completed = overall.recordset[0].Completed;
  const completionPercent = total === 0 ? 0 : Math.round((completed * 100) / total);

  // 2. Weekly productivity: tasks completed in each of the last 6 weeks
  const weeklyResult = await query(
    `SELECT DATEDIFF(WEEK, CompletedAt, GETDATE()) AS WeeksAgo, COUNT(*) AS Total
     FROM Tasks
     WHERE UserID = @userId AND Status = 'Completed'
       AND DATEDIFF(WEEK, CompletedAt, GETDATE()) BETWEEN 0 AND 5
     GROUP BY DATEDIFF(WEEK, CompletedAt, GETDATE())`,
    { userId }
  );
  const weekly = [];
  for (let i = 5; i >= 0; i--) {
    const found = weeklyResult.recordset.find((row) => row.WeeksAgo === i);
    weekly.push({ label: i === 0 ? 'This week' : i + 'w ago', completed: found ? found.Total : 0 });
  }

  // 3. Performance by subject
  const bySubject = await query(
    `SELECT s.SubjectName, COUNT(t.TaskID) AS Total,
            ISNULL(SUM(CASE WHEN t.Status = 'Completed' THEN 1 ELSE 0 END), 0) AS Completed
     FROM Subjects s LEFT JOIN Tasks t ON t.SubjectID = s.SubjectID
     WHERE s.UserID = @userId
     GROUP BY s.SubjectID, s.SubjectName
     HAVING COUNT(t.TaskID) > 0
     ORDER BY s.SubjectName`,
    { userId }
  );

  // 4. Estimated vs actual hours: last 8 completed tasks that have actual hours
  const hours = await query(
    `SELECT TOP 8 TaskName, EstimatedHours, ActualHours
     FROM Tasks
     WHERE UserID = @userId AND Status = 'Completed' AND ActualHours > 0
     ORDER BY CompletedAt DESC`,
    { userId }
  );

  // 5. On time vs late: completed on or before the deadline = on time
  const timing = await query(
    `SELECT ISNULL(SUM(CASE WHEN CompletedAt <= Deadline THEN 1 ELSE 0 END), 0) AS OnTime,
            ISNULL(SUM(CASE WHEN CompletedAt >  Deadline THEN 1 ELSE 0 END), 0) AS Late
     FROM Tasks WHERE UserID = @userId AND Status = 'Completed'`,
    { userId }
  );

  res.json({
    total,
    completed,
    pending: total - completed,
    completionPercent,
    daily: await getDailyCompleted(userId),
    weekly,
    bySubject: bySubject.recordset.map((row) => ({
      subject: row.SubjectName,
      completed: row.Completed,
      pending: row.Total - row.Completed,
      percent: Math.round((row.Completed * 100) / row.Total),
    })),
    hours: hours.recordset
      .reverse()
      .map((row) => ({ task: row.TaskName, estimated: Number(row.EstimatedHours), actual: Number(row.ActualHours) })),
    onTime: timing.recordset[0].OnTime,
    late: timing.recordset[0].Late,
  });
});

module.exports = router;
