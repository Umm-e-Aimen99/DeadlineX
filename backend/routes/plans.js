// routes/plans.js - SaaS plans: list, my plan + usage, switch plan (demo, no real payment).
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { getUserPlan, getUsage } = require('../services/planService');

const router = express.Router();

// GET /api/plans  (public: the landing page pricing uses it)
router.get('/', async (req, res) => {
  const r = await query('SELECT PlanID, PlanName, PriceText, MaxSubjects, MaxTasks, MaxNotes, AutoSync, Description FROM Plans ORDER BY PlanID');
  res.json(r.recordset);
});

// GET /api/plans/me
router.get('/me', requireLogin, async (req, res) => {
  res.json({ plan: await getUserPlan(req.userId), usage: await getUsage(req.userId) });
});

// PUT /api/plans/me  { planId }   -> demo upgrade / downgrade
router.put('/me', requireLogin, async (req, res) => {
  const planId = Number(req.body.planId);
  const plan = await query('SELECT PlanID, PlanName FROM Plans WHERE PlanID = @planId', { planId });
  if (plan.recordset.length === 0) return res.status(400).json({ message: 'Plan not found.' });

  await query('UPDATE Users SET PlanID = @planId WHERE UserID = @userId', { planId, userId: req.userId });
  await query(
    `INSERT INTO Messages (UserID, Subject, MessageBody, MessageType)
     VALUES (@userId, @subject, @body, 'Announcement')`,
    {
      userId: req.userId,
      subject: `You are now on the ${plan.recordset[0].PlanName} plan`,
      body: 'Your plan was changed. (Demo project: no real payment is taken.)',
    }
  );
  res.json({ message: `You are now on the ${plan.recordset[0].PlanName} plan.` });
});

module.exports = router;
