// utils/validation.js - small helper functions used by several routes.
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Returns an error text, or null when the password is fine
function checkPassword(password) {
  if (!password || password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 72) return 'Password is too long (maximum 72 characters).';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

// Trim text; return null if empty so the database stores NULL
function cleanText(value) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

// Optional semester: null or a number from 1 to 12. Returns undefined if invalid.
function parseSemester(value) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 && n <= 12 ? n : undefined;
}

module.exports = { EMAIL_REGEX, checkPassword, cleanText, parseSemester };
