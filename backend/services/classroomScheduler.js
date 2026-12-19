// services/classroomScheduler.js - background Classroom sync (node-cron).
// Syncs students whose plan has AutoSync (Pro / Campus). Free students sync when they log in or click "Sync now".
const cron = require('node-cron');
const { syncAllAutoUsers } = require('./googleClassroom');

let running = false;

function startClassroomScheduler() {
  const schedule = process.env.CLASSROOM_SYNC_CRON || '*/30 * * * *'; // every 30 minutes
  if (!cron.validate(schedule)) return console.error('Invalid CLASSROOM_SYNC_CRON value:', schedule);
  cron.schedule(schedule, async () => {
    if (running) return;
    running = true;
    try { await syncAllAutoUsers(); } catch (err) { console.error('Classroom scheduler error:', err.message); }
    running = false;
  });
  console.log(`Classroom sync scheduler started (cron: ${schedule})`);
}

module.exports = { startClassroomScheduler };
