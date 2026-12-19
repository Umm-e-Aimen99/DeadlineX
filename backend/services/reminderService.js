// services/reminderService.js - the scheduled reminder process (node-cron).
// IMPORTANT: this only runs while the backend (node server.js) is running.
const cron = require('node-cron');
const { query } = require('../db');
const { notifyUser } = require('./notificationService');

let isRunning = false; // stops two checks from overlapping

/*
  Find tasks that need a reminder of one type.
  A task is picked only if:
   - it is not completed
   - the student enabled email + this reminder type
   - the deadline is in the right time window
   - the same reminder was NOT already sent successfully
   - fewer than 3 failed attempts (so we do not retry forever)
*/
async function findDueTasks(reminderType, onlyUserId) {
  let timeCondition = '';
  let prefCondition = '';

  if (reminderType === '24Hours') {
    timeCondition = 't.Deadline > GETDATE() AND t.Deadline <= DATEADD(HOUR, 24, GETDATE())';
    prefCondition = 'p.Reminder24Hours = 1';
  } else if (reminderType === '1Hour') {
    timeCondition = 't.Deadline > GETDATE() AND t.Deadline <= DATEADD(HOUR, 1, GETDATE())';
    prefCondition = 'p.Reminder1Hour = 1';
  } else {
    // Overdue: only tasks that became overdue in the last 7 days
    timeCondition = 't.Deadline < GETDATE() AND t.Deadline >= DATEADD(DAY, -7, GETDATE())';
    prefCondition = 'p.OverdueEmailEnabled = 1';
  }

  const params = { reminderType };
  let userCondition = '';
  if (onlyUserId) {
    userCondition = 'AND t.UserID = @onlyUserId';
    params.onlyUserId = onlyUserId;
  }

  const result = await query(
    `SELECT t.TaskID, t.TaskName, t.TaskType, t.Deadline, t.Status, t.ProgressPercent, s.SubjectName,
            u.UserID, u.FullName, u.Email
     FROM Tasks t
     JOIN Subjects s ON s.SubjectID = t.SubjectID
     JOIN Users u ON u.UserID = t.UserID
     JOIN NotificationPreferences p ON p.UserID = u.UserID
     WHERE t.Status <> 'Completed'
       AND p.EmailEnabled = 1
       AND ${prefCondition}
       AND ${timeCondition}
       ${userCondition}
       AND NOT EXISTS (SELECT 1 FROM EmailNotificationHistory h
                       WHERE h.TaskID = t.TaskID AND h.ReminderType = @reminderType AND h.DeliveryStatus = 'Sent')
       AND (SELECT COUNT(*) FROM EmailNotificationHistory h2
            WHERE h2.TaskID = t.TaskID AND h2.ReminderType = @reminderType AND h2.DeliveryStatus = 'Failed') < 3`,
    params
  );
  return result.recordset;
}

function buildMessage(reminderType, task) {
  const when = new Date(task.Deadline).toLocaleString();
  const what = `${task.TaskType} "${task.TaskName}" (${task.SubjectName})`;

  if (reminderType === '24Hours') {
    return {
      messageType: 'Reminder',
      subject: `Due soon: ${task.TaskName}`,
      body: `Hi ${task.FullName},\nYour ${what} is due on ${when}.\nStatus: ${task.Status}. Progress: ${task.ProgressPercent}%.\nPlan your time and finish it before the deadline!`,
    };
  }
  if (reminderType === '1Hour') {
    return {
      messageType: 'Reminder',
      subject: `Due in 1 hour: ${task.TaskName}`,
      body: `Hi ${task.FullName},\nYour ${what} is due at ${when} - less than one hour left!\nStatus: ${task.Status}. Progress: ${task.ProgressPercent}%.`,
    };
  }
  return {
    messageType: 'Overdue',
    subject: `Overdue: ${task.TaskName}`,
    body: `Hi ${task.FullName},\nYour ${what} was due on ${when} and is not completed yet.\nStatus: ${task.Status}. Progress: ${task.ProgressPercent}%.`,
  };
}

// Check all reminder types once. Pass a userId to check only one student (Settings button).
async function runReminderCheck(onlyUserId) {
  if (isRunning) return { sent: 0, failed: 0, skipped: true };
  isRunning = true;
  const summary = { sent: 0, failed: 0, skipped: false };

  try {
    for (const reminderType of ['24Hours', '1Hour', 'Overdue']) {
      const tasks = await findDueTasks(reminderType, onlyUserId);
      for (const task of tasks) {
        const message = buildMessage(reminderType, task);
        const result = await notifyUser({
          user: { UserID: task.UserID, Email: task.Email },
          subject: message.subject,
          body: message.body,
          messageType: message.messageType,
          taskId: task.TaskID,
          reminderType,
        });
        if (result.ok) summary.sent++;
        else summary.failed++;
      }
    }
  } catch (err) {
    console.error('Reminder check failed:', err.message);
  } finally {
    isRunning = false;
  }

  if (summary.sent || summary.failed) {
    console.log(`Reminder check finished: ${summary.sent} sent, ${summary.failed} failed`);
  }
  return summary;
}

// Start the timer. Default: every 5 minutes.
function startReminderScheduler() {
  const schedule = process.env.REMINDER_CRON || '*/5 * * * *';
  if (!cron.validate(schedule)) {
    console.error('Invalid REMINDER_CRON value:', schedule);
    return;
  }
  cron.schedule(schedule, () => runReminderCheck());
  console.log(`Reminder scheduler started (cron: ${schedule})`);
}

module.exports = { startReminderScheduler, runReminderCheck };
