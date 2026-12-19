// services/emailService.js - sends REAL emails with Nodemailer + SMTP.
// SMTP settings come from the .env file.
const nodemailer = require('nodemailer');

let transporter = null;

function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

// Create the SMTP connection object only once
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true', // true for port 465, false for 587
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

// Wrap the text in a small pastel HTML email
function buildHtml(title, text) {
  const body = String(text)
    .split('\n')
    .map((line) => `<p style="margin:0 0 10px">${escapeHtml(line)}</p>`)
    .join('');
  return `
  <div style="font-family:Arial,sans-serif;background:#FBF5FF;padding:24px">
    <div style="max-width:520px;margin:auto;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #F1E7FC">
      <div style="background:linear-gradient(135deg,#7729E8,#D936B5);color:#fff;padding:18px 24px;font-size:20px;font-weight:bold">DeadlineX</div>
      <div style="padding:24px;color:#211438">
        <h2 style="margin-top:0;color:#4820A8">${escapeHtml(title)}</h2>
        ${body}
      </div>
      <div style="padding:12px 24px;background:#F1E7FC;color:#4820A8;font-size:12px">Plan, Track, Achieve</div>
    </div>
  </div>`;
}

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/*
  sendEmail(to, subject, text)
  Returns { ok: true } when the SMTP server accepted the email,
  or { ok: false, error: 'reason' } when it did not.
  It never pretends success: the caller shows the real result.
*/
async function sendEmail(to, subject, text) {
  if (!isEmailConfigured()) {
    return { ok: false, error: 'SMTP is not configured. Fill SMTP_HOST, SMTP_USER and SMTP_PASS in backend/.env' };
  }
  try {
    const info = await getTransporter().sendMail({
      from: process.env.EMAIL_FROM || process.env.SMTP_USER,
      to,
      subject,
      text,
      html: buildHtml(subject, text),
    });
    if (info.accepted && info.accepted.length > 0) return { ok: true };
    return { ok: false, error: 'The SMTP server did not accept the recipient address.' };
  } catch (err) {
    console.error('Email error:', err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = { sendEmail, isEmailConfigured };
