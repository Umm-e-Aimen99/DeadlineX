// services/notificationService.js
// One function that: (1) tries to send the email, (2) saves a clean record in Messages,
// (3) saves a record in EmailNotificationHistory (for reminders).
const { query } = require('../db');
const { sendEmail } = require('./emailService');

async function notifyUser({ user, subject, body, messageType, taskId, reminderType }) {
  // 1. Try to send the email
  const result = await sendEmail(user.Email, subject, body);
  const status = result.ok ? 'Sent' : 'Failed';
  if (!result.ok) console.error('Email not sent to', user.Email, '-', result.error);

  // 2. Count earlier tries for this reminder, so the inbox gets ONE message, not one per retry
  let earlierTries = 0;
  if (reminderType && taskId) {
    const r = await query(
      'SELECT COUNT(*) AS N FROM EmailNotificationHistory WHERE TaskID = @taskId AND ReminderType = @reminderType',
      { taskId, reminderType }
    );
    earlierTries = r.recordset[0].N;
  }

  // 3. Inbox message: only task information, never an email error
  if (messageType !== 'Test' && earlierTries === 0) {
    await query(
      `INSERT INTO Messages (UserID, Subject, MessageBody, MessageType, EmailStatus)
       VALUES (@userId, @subject, @body, @type, @status)`,
      { userId: user.UserID, subject: subject.slice(0, 200), body: body.slice(0, 2000), type: messageType, status }
    );
  }

  // 4. Remember the attempt
  if (reminderType && taskId) {
    await query(
      `INSERT INTO EmailNotificationHistory (UserID, TaskID, ReminderType, DeliveryStatus)
       VALUES (@userId, @taskId, @reminderType, @status)`,
      { userId: user.UserID, taskId, reminderType, status }
    );
  }
  return result;
}

module.exports = { notifyUser };
