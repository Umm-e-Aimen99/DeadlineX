// server.js - starts the Express backend.
require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const { getPool, query } = require('./db');
const { blockOperators } = require('./middleware/security');
const { startReminderScheduler } = require('./services/reminderService');
const { startClassroomScheduler } = require('./services/classroomScheduler');

if (!process.env.JWT_SECRET) {
  console.error('JWT_SECRET is missing. Copy .env.example to .env and fill it in.');
  process.exit(1);
}
if (process.env.JWT_SECRET.length < 32 || process.env.JWT_SECRET.startsWith('change_this')) {
  console.warn('WARNING: JWT_SECRET is weak. Use a long random text (32+ characters).');
}

const app = express();
app.disable('x-powered-by'); // hide that we use Express

// ---- SECURITY LAYER 1: safe HTTP headers (helmet) ----
// Adds headers that stop clickjacking, MIME sniffing, etc.
app.set('trust proxy', 1); // we sit behind ngrok, so read the visitor's real IP
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// ---- SECURITY LAYER 2: rate limiting (stops spam and password guessing) ----
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false,
  message: { message: 'Too many requests. Please wait a few minutes.' } });
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, skipSuccessfulRequests: true, standardHeaders: true, legacyHeaders: false, // only FAILED attempts count
  message: { message: 'Too many attempts. Please try again in 15 minutes.' } });
app.use('/api', apiLimiter);
app.use(['/api/auth/login', '/api/auth/register', '/api/auth/forgot-password', '/api/auth/reset-password'], loginLimiter);

// CLIENT_URL can hold several addresses separated by commas, e.g. http://localhost:5173,https://deadlinex.vercel.app
// Only our own frontend address(es) may call the API (never the wildcard *)
app.use(cors({
  origin: (process.env.CLIENT_URL || 'http://localhost:5173').split(',').map((x) => x.trim()),
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
}));
app.use(express.json({ limit: '100kb' })); // read JSON sent by React, small size cap
app.use('/api', blockOperators); // {"email": {"$ne": null}} style payloads -> 400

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
    console.error('Health check failed:', err.message);
    res.status(500).json({ status: 'database error' });
  }
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Route not found.' }));

// ---- Safe, central error handler: the client never sees stack traces, file paths or SQL errors ----
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid JSON in the request.' });
  if (err.type === 'entity.too.large') return res.status(413).json({ message: 'Request is too large.' });
  console.error('Server error:', err.message); // the real reason is written only to the server console
  res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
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
