// routes/settings.js - email notification preferences, test email, "check reminders now".
const express = require('express');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { notifyUser } = require('../services/notificationService');
const { isEmailConfigured } = require('../services/emailService');
const { runReminderCheck } = require('../services/reminderService');

const router = express.Router();
router.use(requireLogin);

// GET /api/settings/preferences
router.get('/preferences', async (req, res) => {
  // Create the row if an old account does not have one yet
  await query(
    `IF NOT EXISTS (SELECT 1 FROM NotificationPreferences WHERE UserID = @userId)
       INSERT INTO NotificationPreferences (UserID) VALUES (@userId)`,
    { userId: req.userId }
  );
  const result = await query(
    `SELECT EmailEnabled, Reminder24Hours, Reminder1Hour, OverdueEmailEnabled, CompletionEmailEnabled
     FROM NotificationPreferences WHERE UserID = @userId`,
    { userId: req.userId }
  );
  res.json({ ...result.recordset[0], smtpConfigured: isEmailConfigured() });
});

// PUT /api/settings/preferences
router.put('/preferences', async (req, res) => {
  const b = req.body;
  await query(
    `UPDATE NotificationPreferences
     SET EmailEnabled = @emailEnabled, Reminder24Hours = @r24, Reminder1Hour = @r1,
         OverdueEmailEnabled = @overdue, CompletionEmailEnabled = @completion
     WHERE UserID = @userId`,
    {
      userId: req.userId,
      emailEnabled: b.emailEnabled ? 1 : 0,
      r24: b.reminder24Hours ? 1 : 0,
      r1: b.reminder1Hour ? 1 : 0,
      overdue: b.overdueEmailEnabled ? 1 : 0,
      completion: b.completionEmailEnabled ? 1 : 0,
    }
  );
  res.json({ message: 'Notification settings saved.' });
});

// POST /api/settings/test-email -> sends a REAL email and reports the REAL result
router.post('/test-email', async (req, res) => {
  const userResult = await query('SELECT UserID, Email FROM Users WHERE UserID = @userId', { userId: req.userId });
  const user = userResult.recordset[0];

  const result = await notifyUser({
    user,
    subject: 'DeadlineX test email',
    body: 'This is a test email from DeadlineX. If you can read this, your email notifications work!',
    messageType: 'Test',
  });

  if (!result.ok) {
    return res.status(502).json({ message: 'Email could NOT be sent: ' + result.error });
  }
  res.json({ message: `Test email was sent through the SMTP server to ${user.Email}. Check your inbox (and spam folder).` });
});

// POST /api/settings/run-reminders -> run the reminder check right now for this student (useful for demo)
router.post('/run-reminders', async (req, res) => {
  const summary = await runReminderCheck(req.userId);
  if (summary.skipped) return res.json({ message: 'A reminder check is already running. Try again in a moment.' });
  res.json({
    message: `Reminder check finished: ${summary.sent} email(s) sent, ${summary.failed} failed. See the Messages page.`,
    ...summary,
  });
});

module.exports = router;
