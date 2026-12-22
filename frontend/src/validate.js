// validate.js - shared client-side checks (the server checks again, because the browser can be bypassed).
export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Optional phone format (7-15 digits, may start with +): used if a phone field is ever added
export const PHONE_REGEX = /^\+?[0-9]{7,15}$/;

// Returns an error text, or '' when the password is fine
export function passwordProblem(password) {
  if (!password || password.length < 8) return 'Password must be at least 8 characters.';
  if (password.length > 72) return 'Password is too long (maximum 72 characters).';
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return 'Password needs at least one letter and one number.';
  return '';
}

// Safe link: only http(s) addresses are allowed. A "javascript:" address becomes "#".
export function safeUrl(url) {
  try {
    const u = new URL(String(url), window.location.origin);
    return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : '#';
  } catch (err) {
    return '#';
  }
}
