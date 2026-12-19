// server.js - starts the Express backend.
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { getPool, query } = require('./db');
const { startReminderScheduler } = require('./services/reminderService');
const { startClassroomScheduler } = require('./services/classroomScheduler');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}

const app = express();

// CLIENT_URL can hold several addresses separated by commas
app.use(cors({ origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((x) => x.trim()) }));
app.use(express.json({ limit: '200kb' })); // read JSON sent by React

// ---- Routes (each file handles one feature) ----
app.use('/api/auth', require('./routes/auth'));
app.use('/api/profile', require('./routes/profile'));
app.use('/api/subjects', require('./routes/subjects'));
app.use('/api/tasks', require('./routes/tasks'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/shared', require('./routes/shared')); // public read-only notes
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/performance', require('./routes/performance'));
app.use('/api/messages', require('./routes/messages'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/classroom', require('./routes/classroom'));
app.use('/api/plans', require('./routes/plans'));
app.use('/api/admin', require('./routes/admin'));

// Home page of the backend: just a friendly message (the real website is on port 5173)
app.get('/', (req, res) => {
  res.send(
    '<h2>DeadlineX backend is running</h2>' +
    '<p>Open the website at <a href="http://localhost:5173">http://localhost:5173</a></p>' +
    '<p>Database check: <a href="/api/health">/api/health</a></p>'
  );
});

// Health check: open http://localhost:5000/api/health to test the database connection
app.get('/api/health', async (req, res) => {
  try {
    const result = await query('SELECT DB_NAME() AS DatabaseName, COUNT(*) AS Tables FROM sys.tables');
    res.json({ status: 'ok', database: result.recordset[0].DatabaseName, tables: result.recordset[0].Tables });
  } catch (err) {
    res.status(500).json({ status: 'database error', message: err.message });
  }
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));

// Any error thrown inside a route ends up here
app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  // Show the real cause in the browser while developing (hidden when NODE_ENV=production)
  const detail = process.env.NODE_ENV === 'production' ? '' : ' Cause: ' + err.message;
  res.status(500).json({ message: 'Server error.' + detail });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, async () => {
  console.log(`DeadlineX backend running on http://localhost:${PORT}`);

  try {
    await getPool(); // connect to SQL Server now so problems show immediately
  } catch (err) {
    console.error('Could NOT connect to SQL Server:', err.message);
    console.error('Check DB_* values in backend/.env (see README, section "SQL Server connection").');
  }

  if (process.env.ENABLE_SCHEDULER !== 'false') {
    startReminderScheduler();
    startClassroomScheduler();
  }
});