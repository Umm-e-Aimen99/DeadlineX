// routes/classroom.js - connect / sync / disconnect Google Classroom.
const express = require('express');
const jwt = require('jsonwebtoken');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const gc = require('../services/googleClassroom');

const router = express.Router();
// CLIENT_URL may hold several addresses. The FIRST one is where students are sent back to.
const CLIENT_URL = () => (process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0].trim();

// GET /api/classroom/callback  <- Google sends the student back here (public: no login header possible)
// The "state" is a small signed token we created, so we know WHICH student is returning.
router.get('/callback', async (req, res) => {
  const back = (result, extra = '') => res.redirect(`${CLIENT_URL()}/classroom?${result}${extra}`);
  try {
    if (req.query.error) return back('error=', encodeURIComponent('Google access was not allowed.'));
    const state = jwt.verify(String(req.query.state || ''), process.env.JWT_SECRET);
    await gc.connectWithCode(state.userId, String(req.query.code || ''));
    gc.syncUser(state.userId).catch((err) => console.error('First Classroom sync failed:', err.message));
    back('connected=1');
  } catch (err) {
    console.error('Classroom callback error:', err.message);
    back('error=', encodeURIComponent(err.message));
  }
});

// Everything below needs a logged-in student
router.use(requireLogin);

// GET /api/classroom/status
router.get('/status', async (req, res) => {
  const r = await query(
    'SELECT GoogleEmail, ConnectedAt, LastSyncAt, LastSyncStatus, LastSyncAdded FROM GoogleConnections WHERE UserID = @userId',
    { userId: req.userId }
  );
  const counts = await query(
    `SELECT COUNT(*) AS Total, SUM(CASE WHEN Status = 'Completed' THEN 1 ELSE 0 END) AS Done
     FROM Tasks WHERE UserID = @userId AND Source = 'Classroom'`,
    { userId: req.userId }
  );
  res.json({
    configured: gc.googleConfigured(),
    mock: gc.isMock(),
    connection: r.recordset[0] || null,
    importedTasks: counts.recordset[0].Total,
    importedDone: counts.recordset[0].Done || 0,
  });
});

// POST /api/classroom/connect -> { url }  (React sends the browser to this url)
router.post('/connect', async (req, res) => {
  if (gc.isMock()) {
    const me = await query('SELECT Email FROM Users WHERE UserID = @userId', { userId: req.userId });
    await gc.connectMock(req.userId, me.recordset[0].Email);
    await gc.syncUser(req.userId);
    return res.json({ url: `${CLIENT_URL()}/classroom?connected=1` });
  }
  if (!gc.googleConfigured()) {
    return res.status(400).json({ message: 'Google is not set up yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET to backend/.env (see the guide).' });
  }
  const state = jwt.sign({ userId: req.userId }, process.env.JWT_SECRET, { expiresIn: '10m' });
  res.json({ url: gc.buildAuthUrl(state) });
});

// POST /api/classroom/sync -> "Sync now" button
router.post('/sync', async (req, res) => {
  const has = await query('SELECT 1 AS X FROM GoogleConnections WHERE UserID = @userId', { userId: req.userId });
  if (has.recordset.length === 0) return res.status(400).json({ message: 'Connect Google Classroom first.' });
  try {
    const summary = await gc.syncUser(req.userId);
    if (summary.busy) return res.json({ message: 'A sync is already running. Please wait a moment.', summary });
    res.json({ message: `Sync finished: ${summary.added} new, ${summary.updated} updated.`, summary });
  } catch (err) {
    res.status(502).json({ message: 'Classroom sync failed: ' + err.message });
  }
});

// DELETE /api/classroom -> disconnect (imported tasks stay)
router.delete('/', async (req, res) => {
  await query('DELETE FROM GoogleConnections WHERE UserID = @userId', { userId: req.userId });
  res.json({ message: 'Google Classroom disconnected. Your imported tasks were kept.' });
});

module.exports = router;
