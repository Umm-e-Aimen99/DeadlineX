// routes/admin.js - admin console: platform statistics and user/plan management.
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const requireAdmin = require('../middleware/admin');
const { idParam } = require('../middleware/security');

const router = express.Router();
router.use(requireLogin, requireAdmin);
router.param('id', idParam);

// GET /api/admin/stats  -> numbers for the cards (all calculated with COUNT in SQL)
router.get('/stats', async (req, res) => {
  const r = await query(
    `SELECT (SELECT COUNT(*) FROM Users) AS Users,
            (SELECT COUNT(*) FROM Tasks) AS Tasks,
            (SELECT COUNT(*) FROM Tasks WHERE Source = 'Classroom') AS ClassroomTasks,
            (SELECT COUNT(*) FROM GoogleConnections) AS ClassroomConnections,
            (SELECT COUNT(*) FROM Notes) AS Notes,
            (SELECT COUNT(*) FROM Users WHERE CreatedAt >= DATEADD(DAY, -7, GETDATE())) AS NewUsers7Days`
  );
  const plans = await query(
    `SELECT p.PlanName, COUNT(u.UserID) AS Users
     FROM Plans p LEFT JOIN Users u ON u.PlanID = p.PlanID GROUP BY p.PlanID, p.PlanName ORDER BY p.PlanID`
  );
  res.json({ ...r.recordset[0], plans: plans.recordset });
});

// GET /api/admin/users?q=
router.get('/users', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const r = await query(
    `SELECT TOP 200 u.UserID, u.FullName, u.Email, u.University, u.Role, u.PlanID, p.PlanName, u.CreatedAt,
            (SELECT COUNT(*) FROM Tasks t WHERE t.UserID = u.UserID) AS TaskCount,
            CASE WHEN EXISTS (SELECT 1 FROM GoogleConnections g WHERE g.UserID = u.UserID) THEN 1 ELSE 0 END AS ClassroomConnected
     FROM Users u JOIN Plans p ON p.PlanID = u.PlanID
     WHERE (@q = '' OR u.FullName LIKE '%' + @q + '%' OR u.Email LIKE '%' + @q + '%')
     ORDER BY u.CreatedAt DESC`,
    { q }
  );
  res.json(r.recordset);
});

// PUT /api/admin/users/:id/plan  { planId }
router.put('/users/:id/plan', async (req, res) => {
  const result = await query('UPDATE Users SET PlanID = @planId WHERE UserID = @id', {
    planId: Number(req.body.planId),
    id: Number(req.params.id),
  });
  if (result.rowsAffected[0] === 0) return res.status(404).json({ message: 'User not found.' });
  res.json({ message: 'Plan updated.' });
});

module.exports = router;
