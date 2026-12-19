// services/planService.js - SaaS plans (Free / Pro / Campus) and usage limits.
// Every user has a PlanID. The Plans table says how many subjects, tasks and notes the plan allows.
// A limit of NULL means "unlimited".
const { query } = require('../db');

// What we count for each limit type
const COUNT_SQL = {
  tasks: 'SELECT COUNT(*) AS Used FROM Tasks WHERE UserID = @userId',
  subjects: 'SELECT COUNT(*) AS Used FROM Subjects WHERE UserID = @userId',
  notes: 'SELECT COUNT(*) AS Used FROM Notes WHERE UserID = @userId',
};
const LIMIT_COLUMN = { tasks: 'MaxTasks', subjects: 'MaxSubjects', notes: 'MaxNotes' };

async function getUserPlan(userId) {
  const r = await query(
    `SELECT p.PlanID, p.PlanName, p.PriceText, p.MaxTasks, p.MaxSubjects, p.MaxNotes, p.AutoSync, p.Description
     FROM Users u JOIN Plans p ON p.PlanID = u.PlanID WHERE u.UserID = @userId`,
    { userId }
  );
  return r.recordset[0];
}

// Returns { ok: true } or { ok: false, message }
async function checkLimit(userId, what) {
  const plan = await getUserPlan(userId);
  if (!plan) return { ok: true };
  const max = plan[LIMIT_COLUMN[what]];
  if (max === null || max === undefined) return { ok: true }; // unlimited

  const used = (await query(COUNT_SQL[what], { userId })).recordset[0].Used;
  if (used >= max) {
    return {
      ok: false,
      message: `Your ${plan.PlanName} plan allows only ${max} ${what}. Upgrade on the Plan page to add more.`,
    };
  }
  return { ok: true, used, max };
}

// How many tasks can still be added (Infinity when unlimited). Used by the Classroom import.
async function remainingTasks(userId) {
  const plan = await getUserPlan(userId);
  if (!plan || plan.MaxTasks === null) return Infinity;
  const used = (await query(COUNT_SQL.tasks, { userId })).recordset[0].Used;
  return Math.max(plan.MaxTasks - used, 0);
}

async function getUsage(userId) {
  const out = {};
  for (const key of Object.keys(COUNT_SQL)) {
    out[key] = (await query(COUNT_SQL[key], { userId })).recordset[0].Used;
  }
  return out;
}

module.exports = { getUserPlan, checkLimit, remainingTasks, getUsage };
