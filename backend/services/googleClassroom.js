// services/googleClassroom.js - everything about Google Classroom in ONE file.
//
// How it works (OAuth 2.0 "authorization code" flow):
//  1. Student clicks "Connect Google Classroom" -> we send him to Google's consent page.
//  2. Google sends him back to /api/classroom/callback?code=...
//  3. We exchange the code for a REFRESH TOKEN and save it ENCRYPTED in GoogleConnections.
//  4. To sync, we use the refresh token to get a short-lived access token, then call the
//     Classroom REST API: courses -> courseWork (assignments) -> studentSubmissions (done or not).
//  5. Every Google item is saved with its Google id (ExternalID), so syncing again never duplicates it.
//
// CLASSROOM_MOCK=true  -> uses fake demo data instead of Google (safe for a viva demo without internet).
const crypto = require('crypto');
const { query } = require('../db');
const { remainingTasks } = require('./planService');

const SCOPES = [
  'openid',
  'email',
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
].join(' ');

const isMock = () => process.env.CLASSROOM_MOCK === 'true';
const googleConfigured = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

// ---------- Encrypt / decrypt the refresh token (AES-256-GCM) ----------
function encryptionKey() {
  return crypto.createHash('sha256').update(process.env.TOKEN_ENC_KEY || process.env.JWT_SECRET).digest();
}
function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(text, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
}
function decrypt(payload) {
  const [iv, tag, data] = payload.split('.').map((x) => Buffer.from(x, 'base64'));
  const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
}

// ---------- Step 1: the Google consent URL ----------
function buildAuthUrl(state) {
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline', // gives us a refresh token
    prompt: 'consent',      // always show consent so the refresh token is returned
    state,
  });
  return 'https://accounts.google.com/o/oauth2/v2/auth?' + params.toString();
}

async function postForm(url, fields) {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const err = new Error(data.error_description || data.error || 'Google request failed');
    err.code = data.error;
    throw err;
  }
  return data;
}

// ---------- Step 2/3: exchange the code, remember the student's Google email + refresh token ----------
async function connectWithCode(userId, code) {
  const tokens = await postForm('https://oauth2.googleapis.com/token', {
    code,
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    redirect_uri: process.env.GOOGLE_REDIRECT_URI,
    grant_type: 'authorization_code',
  });
  if (!tokens.refresh_token) throw new Error('Google did not return a refresh token. Remove DeadlineX from your Google account permissions and try again.');

  // The id_token (a JWT) contains the Google email. We only read it, it came straight from Google over HTTPS.
  const payload = JSON.parse(Buffer.from(tokens.id_token.split('.')[1], 'base64url').toString('utf8'));
  await saveConnection(userId, payload.email, tokens.refresh_token);
  return payload.email;
}

async function saveConnection(userId, googleEmail, refreshToken) {
  const encrypted = encrypt(refreshToken);
  const existing = await query('SELECT ConnectionID FROM GoogleConnections WHERE UserID = @userId', { userId });
  if (existing.recordset.length === 0) {
    await query(
      'INSERT INTO GoogleConnections (UserID, GoogleEmail, RefreshToken) VALUES (@userId, @googleEmail, @encrypted)',
      { userId, googleEmail, encrypted }
    );
  } else {
    await query(
      `UPDATE GoogleConnections SET GoogleEmail = @googleEmail, RefreshToken = @encrypted,
              ConnectedAt = GETDATE(), LastSyncStatus = NULL WHERE UserID = @userId`,
      { userId, googleEmail, encrypted }
    );
  }
}

// Mock mode: "connect" without Google
async function connectMock(userId, email) {
  await saveConnection(userId, email, 'mock-refresh-token');
}

// ---------- Step 4: talk to the Classroom API ----------
async function getAccessToken(refreshToken) {
  const data = await postForm('https://oauth2.googleapis.com/token', {
    client_id: process.env.GOOGLE_CLIENT_ID,
    client_secret: process.env.GOOGLE_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  });
  return data.access_token;
}

// Call one Classroom endpoint; follows nextPageToken so we get every page
async function classroomList(accessToken, path, params, listKey) {
  const items = [];
  let pageToken = '';
  do {
    const search = new URLSearchParams({ ...params, pageSize: '100' });
    if (pageToken) search.set('pageToken', pageToken);
    const response = await fetch(`https://classroom.googleapis.com/v1/${path}?${search}`, {
      headers: { Authorization: 'Bearer ' + accessToken },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const err = new Error((data.error && data.error.message) || 'Classroom API error');
      err.status = response.status;
      throw err;
    }
    items.push(...(data[listKey] || []));
    pageToken = data.nextPageToken || '';
  } while (pageToken);
  return items;
}

// Fake data for CLASSROOM_MOCK=true (dates are relative to today)
function mockData() {
  const day = (n) => {
    const d = new Date(Date.now() + n * 86400000);
    return { dueDate: { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() }, dueTime: { hours: 18, minutes: 0 } };
  };
  return [
    {
      course: { id: 'mock-c1', name: 'Database Systems (Classroom)', section: 'BSCS-5A' },
      work: [
        { id: 'mock-w1', title: 'ER Diagram Assignment', description: 'Draw an ERD for a library system.', workType: 'ASSIGNMENT', alternateLink: 'https://classroom.google.com', ...day(2) },
        { id: 'mock-w2', title: 'SQL Quiz 2', description: 'Joins and GROUP BY.', workType: 'MULTIPLE_CHOICE_QUESTION', alternateLink: 'https://classroom.google.com', ...day(5) },
        { id: 'mock-w3', title: 'Normalization Worksheet', workType: 'ASSIGNMENT', alternateLink: 'https://classroom.google.com', ...day(-3) },
      ],
      submissions: { 'mock-w3': 'TURNED_IN' },
    },
    {
      course: { id: 'mock-c2', name: 'Web Engineering (Classroom)', section: 'BSCS-5A' },
      work: [
        { id: 'mock-w4', title: 'React Mini Project', description: 'Build a to-do app.', workType: 'ASSIGNMENT', alternateLink: 'https://classroom.google.com', ...day(7) },
        { id: 'mock-w5', title: 'Short question: REST vs GraphQL', workType: 'SHORT_ANSWER_QUESTION', alternateLink: 'https://classroom.google.com', ...day(1) },
        { id: 'mock-w6', title: 'Course feedback (no due date)', workType: 'ASSIGNMENT' },
      ],
      submissions: {},
    },
  ];
}

// Read everything from Google (or the mock) in one simple shape
async function fetchClassroomData(refreshToken) {
  if (isMock()) return mockData();

  const accessToken = await getAccessToken(refreshToken);
  const courses = await classroomList(accessToken, 'courses', { studentId: 'me', courseStates: 'ACTIVE' }, 'courses');
  const result = [];
  for (const course of courses) {
    const work = await classroomList(accessToken, `courses/${course.id}/courseWork`, { courseWorkStates: 'PUBLISHED' }, 'courseWork');
    // "-" means "all coursework of this course": one call gives every submission of this student
    const subs = await classroomList(accessToken, `courses/${course.id}/courseWork/-/studentSubmissions`, { userId: 'me' }, 'studentSubmissions');
    const submissions = {};
    subs.forEach((s) => { submissions[s.courseWorkId] = s.state; });
    result.push({ course, work, submissions });
  }
  return result;
}

// Google due dates are UTC. Convert to a JS Date (stored as local time by the DB layer)
function dueToDate(work) {
  if (!work.dueDate) return null;
  const t = work.dueTime || {};
  return new Date(Date.UTC(work.dueDate.year, work.dueDate.month - 1, work.dueDate.day, t.hours || 0, t.minutes || 0));
}

// Classroom workType -> DeadlineX task type
function mapType(work) {
  const title = (work.title || '').toLowerCase();
  if (title.includes('quiz') || work.workType === 'MULTIPLE_CHOICE_QUESTION') return 'Quiz';
  if (title.includes('exam') || title.includes('midterm') || title.includes('final')) return 'Exam';
  if (title.includes('project')) return 'Project';
  if (title.includes('lab')) return 'Lab';
  return 'Assignment';
}

// ---------- Save into our own tables (upsert by ExternalID) ----------
async function upsertSubject(userId, course) {
  const externalId = 'gc-' + course.id;
  const name = (course.name || 'Classroom course').slice(0, 100);
  const found = await query('SELECT SubjectID FROM Subjects WHERE UserID = @userId AND ExternalID = @externalId', { userId, externalId });
  if (found.recordset.length > 0) {
    await query('UPDATE Subjects SET SubjectName = @name WHERE SubjectID = @id', { id: found.recordset[0].SubjectID, name });
    return found.recordset[0].SubjectID;
  }
  const user = await query('SELECT Semester FROM Users WHERE UserID = @userId', { userId });
  const semester = (user.recordset[0] && user.recordset[0].Semester) || 1;
  const code = ('GC-' + String(course.id).slice(-8)).slice(0, 20);
  const inserted = await query(
    `INSERT INTO Subjects (UserID, SubjectName, SubjectCode, Semester, Description, Source, ExternalID)
     OUTPUT INSERTED.SubjectID
     VALUES (@userId, @name, @code, @semester, @description, 'Classroom', @externalId)`,
    { userId, name, code, semester, description: course.section ? 'Section ' + course.section : 'Imported from Google Classroom', externalId }
  );
  return inserted.recordset[0].SubjectID;
}

/*
  syncUser(userId) -> { added, updated, skippedNoDate, skippedLimit, courses }
  Rules:
   - only coursework WITH a due date is imported (DeadlineX needs a deadline)
   - old work (due more than 30 days ago) is ignored
   - TURNED_IN / RETURNED in Classroom  -> Completed in DeadlineX
   - if the student already finished it in DeadlineX we never mark it "not completed" again
*/
const runningFor = new Set(); // stops two syncs of the same student at the same time

async function syncUser(userId) {
  if (runningFor.has(userId)) return { busy: true, added: 0, updated: 0, skippedNoDate: 0, skippedLimit: 0, courses: 0 };
  runningFor.add(userId);
  const summary = { added: 0, updated: 0, skippedNoDate: 0, skippedLimit: 0, courses: 0 };

  try {
    const conn = (await query('SELECT RefreshToken FROM GoogleConnections WHERE UserID = @userId', { userId })).recordset[0];
    if (!conn) throw new Error('Google Classroom is not connected.');

    let data;
    try {
      data = await fetchClassroomData(decrypt(conn.RefreshToken));
    } catch (err) {
      const needReconnect = err.code === 'invalid_grant' || err.status === 401 || err.status === 403;
      await query('UPDATE GoogleConnections SET LastSyncAt = GETDATE(), LastSyncStatus = @status WHERE UserID = @userId', {
        userId,
        status: (needReconnect ? 'Reconnect needed: ' : 'Error: ') + err.message.slice(0, 150),
      });
      throw err;
    }

    let canAdd = await remainingTasks(userId);
    const oldestAllowed = Date.now() - 30 * 86400000;

    for (const { course, work, submissions } of data) {
      summary.courses++;
      const subjectId = await upsertSubject(userId, course);

      for (const item of work) {
        const deadline = dueToDate(item);
        if (!deadline) { summary.skippedNoDate++; continue; }
        if (deadline.getTime() < oldestAllowed) continue;

        const state = submissions[item.id];
        const done = state === 'TURNED_IN' || state === 'RETURNED';
        const externalId = 'gc-' + course.id + '-' + item.id;
        const name = (item.title || 'Classroom work').slice(0, 150);
        const description = (item.description || '').slice(0, 1000) || null;
        const link = item.alternateLink ? String(item.alternateLink).slice(0, 500) : null;

        const found = await query('SELECT TaskID, Status FROM Tasks WHERE UserID = @userId AND ExternalID = @externalId', { userId, externalId });

        if (found.recordset.length > 0) {
          const old = found.recordset[0];
          // Update title / deadline from Classroom. Completed in Classroom -> Completed here.
          if (done && old.Status !== 'Completed') {
            await query(
              `UPDATE Tasks SET TaskName = @name, Deadline = @deadline, Description = @description,
                      Status = 'Completed', ProgressPercent = 100, CompletedAt = GETDATE()
               WHERE TaskID = @id`,
              { id: old.TaskID, name, deadline, description }
            );
          } else {
            await query('UPDATE Tasks SET TaskName = @name, Deadline = @deadline, Description = @description WHERE TaskID = @id',
              { id: old.TaskID, name, deadline, description });
          }
          summary.updated++;
        } else {
          if (canAdd <= 0) { summary.skippedLimit++; continue; }
          await query(
            `INSERT INTO Tasks (UserID, SubjectID, TaskName, TaskType, Description, DifficultyLevel, Deadline,
                                EstimatedHours, Status, ProgressPercent, CompletedAt, Source, ExternalID, ExternalLink)
             VALUES (@userId, @subjectId, @name, @type, @description, 'Medium', @deadline,
                     2, @status, @progress, @completedAt, 'Classroom', @externalId, @link)`,
            {
              userId, subjectId, name, type: mapType(item), description, deadline,
              status: done ? 'Completed' : 'Not Started',
              progress: done ? 100 : 0,
              completedAt: done ? new Date() : null,
              externalId, link,
            }
          );
          canAdd--;
          summary.added++;
        }
      }
    }

    const status = `OK: ${summary.added} new, ${summary.updated} updated` + (summary.skippedLimit ? `, ${summary.skippedLimit} blocked by plan limit` : '');
    await query(
      'UPDATE GoogleConnections SET LastSyncAt = GETDATE(), LastSyncStatus = @status, LastSyncAdded = @added WHERE UserID = @userId',
      { userId, status, added: summary.added }
    );

    // Tell the student in the Messages inbox (only when something new arrived)
    if (summary.added > 0) {
      await query(
        `INSERT INTO Messages (UserID, Subject, MessageBody, MessageType)
         VALUES (@userId, @subject, @body, 'Announcement')`,
        {
          userId,
          subject: `${summary.added} new task(s) imported from Google Classroom`,
          body: `DeadlineX added ${summary.added} new task(s) from your Google Classroom courses. Open the Tasks page to see them.`,
        }
      );
    }
    return summary;
  } finally {
    runningFor.delete(userId);
  }
}

// Sync every student who has a connection AND a plan with AutoSync (called by the scheduler)
async function syncAllAutoUsers() {
  const users = await query(
    `SELECT g.UserID FROM GoogleConnections g
     JOIN Users u ON u.UserID = g.UserID JOIN Plans p ON p.PlanID = u.PlanID
     WHERE p.AutoSync = 1 AND (g.LastSyncStatus IS NULL OR g.LastSyncStatus NOT LIKE 'Reconnect needed%')`
  );
  for (const row of users.recordset) {
    try { await syncUser(row.UserID); } catch (err) { console.error('Classroom sync failed for user', row.UserID, '-', err.message); }
  }
}

module.exports = { isMock, googleConfigured, buildAuthUrl, connectWithCode, connectMock, syncUser, syncAllAutoUsers, encrypt, decrypt };
