// routes/profile.js - view/update profile and change password.
const express = require('express');
const bcrypt = require('bcrypt');
const { query } = require('../db');
const requireLogin = require('../middleware/auth');
const { checkPassword, cleanText, parseSemester } = require('../utils/validation');

const router = express.Router();
router.use(requireLogin); // every route below needs a logged-in student

// GET /api/profile
router.get('/', async (req, res) => {
  const result = await query(
    `SELECT u.UserID, u.FullName, u.Email, u.University, u.DegreeProgram, u.Semester, u.CreatedAt,
            u.Role, u.PlanID, p.PlanName
     FROM Users u JOIN Plans p ON p.PlanID = u.PlanID WHERE u.UserID = @userId`,
    { userId: req.userId }
  );
  if (result.recordset.length === 0) return res.status(404).json({ message: 'User not found.' });
  res.json(result.recordset[0]);
});

// PUT /api/profile
router.put('/', async (req, res) => {
  const name = cleanText(req.body.fullName);
  const semester = parseSemester(req.body.semester);

  if (!name || name.length < 2 || name.length > 100) {
    return res.status(400).json({ message: 'Please enter your full name (2-100 characters).' });
  }
  if (semester === undefined) {
    return res.status(400).json({ message: 'Semester must be a number from 1 to 12.' });
  }

  const university = cleanText(req.body.university);
  const degree = cleanText(req.body.degreeProgram);
  if ((university && university.length > 150) || (degree && degree.length > 100)) {
    return res.status(400).json({ message: 'University (max 150) or degree program (max 100) is too long.' });
  }

  await query(
    `UPDATE Users SET FullName = @name, University = @university,
                      DegreeProgram = @degree, Semester = @semester
     WHERE UserID = @userId`,
    {
      name,
      university,
      degree,
      semester,
      userId: req.userId,
    }
  );
  res.json({ message: 'Profile updated.' });
});

// PUT /api/profile/password
router.put('/password', async (req, res) => {
  const { currentPassword, newPassword, confirmPassword } = req.body;

  const passwordError = checkPassword(newPassword);
  if (passwordError) return res.status(400).json({ message: passwordError });
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ message: 'New passwords do not match.' });
  }

  const result = await query('SELECT PasswordHash FROM Users WHERE UserID = @userId', { userId: req.userId });
  const matches = await bcrypt.compare(currentPassword || '', result.recordset[0].PasswordHash);
  if (!matches) return res.status(400).json({ message: 'Your current password is incorrect.' });

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await query('UPDATE Users SET PasswordHash = @passwordHash WHERE UserID = @userId', {
    passwordHash,
    userId: req.userId,
  });
  res.json({ message: 'Password changed successfully.' });
});

module.exports = router;
