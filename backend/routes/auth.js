// routes/auth.js - register, login, forgot/reset password.
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body } = require('express-validator');
const { query } = require('../db');
const { handleValidation } = require('../middleware/security');
const gc = require('../services/googleClassroom');
const { sendEmail } = require('../services/emailService');
const { EMAIL_REGEX, checkPassword, cleanText, parseSemester } = require('../utils/validation');

const router = express.Router();

// ---- Server-side validation rules (express-validator). Postman/cURL cannot skip these: bad data -> HTTP 400 ----
const emailRule = (field = 'email') =>
  body(field).isString().withMessage('Please enter a valid email address.')
    .bail().trim().isLength({ max: 150 }).matches(EMAIL_REGEX).withMessage('Please enter a valid email address.');
const passwordRule = (field) =>
  body(field).isString().withMessage('Password is required.')
    .bail().isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters.')
    .bail().matches(/[A-Za-z]/).withMessage('Password must contain at least one letter and one number.')
    .bail().matches(/[0-9]/).withMessage('Password must contain at least one letter and one number.');

const registerRules = [
  body('fullName').isString().withMessage('Please enter your full name (2-100 characters).')
    .bail().trim().isLength({ min: 2, max: 100 }).withMessage('Please enter your full name (2-100 characters).'),
  emailRule(),
  passwordRule('password'),
  body('confirmPassword').isString().withMessage('Passwords do not match.'),
  body('university').optional({ values: 'falsy' }).isString().isLength({ max: 150 }).withMessage('University is too long.'),
  body('degreeProgram').optional({ values: 'falsy' }).isString().isLength({ max: 100 }).withMessage('Degree program is too long.'),
  body('semester').optional({ values: 'falsy' }).isInt({ min: 1, max: 12 }).withMessage('Semester must be a number from 1 to 12.'),
  handleValidation,
];
const loginRules = [
  emailRule(),
  body('password').isString().withMessage('Please enter your email and password.')
    .bail().isLength({ min: 1, max: 128 }).withMessage('Please enter your email and password.'),
  body('rememberMe').optional().isBoolean().withMessage('Invalid request data.'),
  handleValidation,
];
const forgotRules = [emailRule(), handleValidation];
const resetRules = [
  body('token').isString().isLength({ min: 10, max: 200 }).withMessage('Reset link is invalid.'),
  passwordRule('newPassword'),
  handleValidation,
];

// POST /api/auth/register
router.post('/register', registerRules, async (req, res) => {
  const { fullName, email, password, confirmPassword, university, degreeProgram, semester } = req.body;

  // ---- 1. Validate ----
  const name = cleanText(fullName);
  const cleanEmail = cleanText(email) ? email.trim().toLowerCase() : null;
  const semesterNumber = parseSemester(semester);

  if (!name || name.length < 2 || name.length > 100) {
    return res.status(400).json({ message: 'Please enter your full name (2-100 characters).' });
  }
  if (!cleanEmail || !EMAIL_REGEX.test(cleanEmail) || cleanEmail.length > 150) {
    return res.status(400).json({ message: 'Please enter a valid email address.' });
  }
  const passwordError = checkPassword(password);
  if (passwordError) return res.status(400).json({ message: passwordError });
  if (password !== confirmPassword) {
    return res.status(400).json({ message: 'Passwords do not match.' });
  }
  if (semesterNumber === undefined) {
    return res.status(400).json({ message: 'Semester must be a number from 1 to 12.' });
  }

  // ---- 2. Prevent duplicate email ----
  const existing = await query('SELECT UserID FROM Users WHERE Email = @email', { email: cleanEmail });
  if (existing.recordset.length > 0) {
    return res.status(409).json({ message: 'This email is already registered. Please log in.' });
  }

  // ---- 3. Hash the password and save the student ----
  const passwordHash = await bcrypt.hash(password, 10);
  const inserted = await query(
    `INSERT INTO Users (FullName, Email, PasswordHash, University, DegreeProgram, Semester)
     OUTPUT INSERTED.UserID
     VALUES (@name, @email, @passwordHash, @university, @degree, @semester)`,
    {
      name,
      email: cleanEmail,
      passwordHash,
      university: cleanText(university),
      degree: cleanText(degreeProgram),
      semester: semesterNumber,
    }
  );
  const newUserId = inserted.recordset[0].UserID;

  // ---- 4. Default notification settings + a welcome announcement ----
  await query('INSERT INTO NotificationPreferences (UserID) VALUES (@userId)', { userId: newUserId });
  await query(
    `INSERT INTO Messages (UserID, Subject, MessageBody, MessageType)
     VALUES (@userId, 'Welcome to DeadlineX!',
     'Connect Google Classroom to import your assignments automatically, or add subjects and tasks yourself. Plan, Track, Achieve!', 'Announcement')`,
    { userId: newUserId }
  );

  res.status(201).json({ message: 'Account created successfully. You can log in now.' });
});

// POST /api/auth/login
router.post('/login', loginRules, async (req, res) => {
  const { email, password, rememberMe } = req.body;
  if (!email || !password) {
    return res.status(400).json({ message: 'Please enter your email and password.' });
  }

  const result = await query(
    'SELECT UserID, FullName, Email, PasswordHash, Role FROM Users WHERE Email = @email',
    { email: String(email).trim().toLowerCase() }
  );
  const user = result.recordset[0];

  // Same message for "no user" and "wrong password" so attackers cannot find which emails exist
  const passwordOk = user ? await bcrypt.compare(password, user.PasswordHash) : false;
  if (!passwordOk) {
    return res.status(401).json({ message: 'Incorrect email or password.' });
  }

  // The token expires: 1 day normally, 30 days if "remember me" is ticked
  const token = jwt.sign({ userId: user.UserID }, process.env.JWT_SECRET, {
    expiresIn: rememberMe ? '30d' : '1d',
  });

  // If this student already linked Google Classroom, fetch new work in the background right now.
  // (We do not wait for it, so login stays fast.)
  query('SELECT 1 AS X FROM GoogleConnections WHERE UserID = @userId', { userId: user.UserID })
    .then((r) => { if (r.recordset.length > 0) return gc.syncUser(user.UserID); })
    .catch((err) => console.error('Sync on login failed:', err.message));

  res.json({ token, user: { userId: user.UserID, fullName: user.FullName, email: user.Email, role: user.Role } });
});

// POST /api/auth/forgot-password - emails a reset link (valid for 30 minutes)
router.post('/forgot-password', forgotRules, async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  // Always the same reply, so nobody can test which emails are registered
  const reply = { message: 'If this email is registered, a password reset link has been sent.' };
  if (!EMAIL_REGEX.test(email)) return res.json(reply);

  const result = await query('SELECT UserID FROM Users WHERE Email = @email', { email });
  if (result.recordset.length === 0) return res.json(reply);

  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex'); // store only the hash
  await query(
    `INSERT INTO PasswordResets (UserID, TokenHash, ExpiresAt)
     VALUES (@userId, @tokenHash, DATEADD(MINUTE, 30, GETDATE()))`,
    { userId: result.recordset[0].UserID, tokenHash }
  );

  const link = `${process.env.CLIENT_URL || 'http://localhost:5173'}/forgot-password?token=${rawToken}`;
  const sent = await sendEmail(email, 'Reset your DeadlineX password', `Click this link to choose a new password (valid for 30 minutes):\n${link}`);
  if (!sent.ok) {
    // Helpful while developing: the link is printed in the backend console
    console.log('Email failed (' + sent.error + '). Reset link for testing:', link);
  }
  res.json(reply);
});

// POST /api/auth/reset-password
router.post('/reset-password', resetRules, async (req, res) => {
  const { token, newPassword } = req.body;
  const passwordError = checkPassword(newPassword);
  if (passwordError) return res.status(400).json({ message: passwordError });
  if (!token) return res.status(400).json({ message: 'Reset link is invalid.' });

  const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const result = await query(
    `SELECT ResetID, UserID FROM PasswordResets
     WHERE TokenHash = @tokenHash AND UsedAt IS NULL AND ExpiresAt > GETDATE()`,
    { tokenHash }
  );
  if (result.recordset.length === 0) {
    return res.status(400).json({ message: 'This reset link is invalid or has expired.' });
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await query('UPDATE Users SET PasswordHash = @passwordHash WHERE UserID = @userId', {
    passwordHash,
    userId: result.recordset[0].UserID,
  });
  await query('UPDATE PasswordResets SET UsedAt = GETDATE() WHERE ResetID = @id', {
    id: result.recordset[0].ResetID,
  });

  res.json({ message: 'Password changed. You can log in now.' });
});

module.exports = router;
