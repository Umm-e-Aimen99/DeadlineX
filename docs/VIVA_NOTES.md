# DeadlineX - Viva Preparation Notes

## 1. System architecture (explain in 30 seconds)

```
 Browser (React, port 5173)
        |  fetch('/api/...')  + JWT in the Authorization header
        v
 Express backend (Node, port 5000)
   server.js -> routes/*.js -> db.js ---------> Microsoft SQL Server (DeadlineX database)
        |                                  
        +-> services/emailService.js  ----> SMTP server (Gmail) -> student's inbox
        +-> services/reminderService.js (node-cron, every 5 minutes)
```

1. React shows pages and sends requests to `/api/...` (Vite forwards them to Express).
2. `middleware/auth.js` checks the JWT and puts the student's id in `req.userId`.
3. A route runs a **parameterized SQL query** through `db.js`. Every query contains `WHERE UserID = @userId`, so a student only ever sees their own rows.
4. The scheduler runs inside the backend process, reads deadlines from SQL, sends emails with Nodemailer and records the result in SQL.

## 2. Where are the tables created?

- File: **`database/schema.sql`**. It starts with `CREATE DATABASE DeadlineX`, then one `CREATE TABLE` per table, then indexes.
- Each statement is wrapped in `IF OBJECT_ID(...) IS NULL`, so running it again never deletes data.
- The Node app only *uses* the tables. The connection is in **`backend/db.js`** (settings come from `backend/.env`).

## 3. ERD explanation

```
Users (1) ──< Subjects (1) ──< Tasks (1) ──< EmailNotificationHistory
  │                              │
  │                              └──< Notes (optional link)  >── Subjects (optional link)
  ├──< Tasks            Notes (1) ── (0..1) SharedNotes
  ├──< Notes
  ├──< Messages
  ├── (1:1) NotificationPreferences
  └──< PasswordResets
```

| Relationship | Meaning |
|---|---|
| Users 1 - N Subjects | A student has many subjects. `UNIQUE(UserID, SubjectCode)` stops duplicate codes. |
| Subjects 1 - N Tasks | A task belongs to one subject. |
| Users 1 - N Tasks | Stored too, so every query can filter by student without a join. |
| Users 1 - N Notes | `SubjectID` and `TaskID` are **nullable** foreign keys (a note may be linked or free). |
| Notes 1 - 0..1 SharedNotes | `UNIQUE(NoteID)` gives at most one share row per note; `IsActive` turns sharing on/off. |
| Users 1 - N Messages | The inbox. `IsDeleted` = soft delete. |
| Users 1 - 1 NotificationPreferences | `UNIQUE(UserID)`. |
| Tasks 1 - N EmailNotificationHistory | Which reminder was sent for which task. |

**Constraints to mention**
- PK on every table (`IDENTITY`), FKs between tables, `UNIQUE` on `Users.Email`, `SharedNotes.ShareToken`.
- `CHECK`: task type, difficulty, status lists; progress 0-100; hours >= 0; semester 1-12; message type; email status.
- `CK_Tasks_Completed`: `CompletedAt` is filled **only** when `Status = 'Completed'`.
- Filtered unique index `UX_EmailHistory_Sent (TaskID, ReminderType) WHERE DeliveryStatus='Sent'` -> the database itself prevents duplicate reminder emails.

**Normalization:** every table holds facts about one thing; subject names are stored once in `Subjects` and referenced by `SubjectID`; preferences are separate from users; no repeating groups (3NF). Performance numbers are **not stored**; they are computed with `COUNT`, `SUM`, `GROUP BY` when needed, so they can never become out of date.

## 4. Live database demo script (run these in SSMS in front of your teacher)

```sql
USE DeadlineX;

-- 1) Show all tables
SELECT name FROM sys.tables ORDER BY name;

-- 2) A table's structure
EXEC sp_help 'Tasks';

-- 3) Passwords are hashed, never plain text
SELECT UserID, FullName, Email, PasswordHash FROM Users;

-- 4) Tasks with their subject (JOIN)
SELECT t.TaskName, s.SubjectName, t.Deadline, t.Status
FROM Tasks t JOIN Subjects s ON s.SubjectID = t.SubjectID
ORDER BY t.Deadline;

-- 5) The dashboard numbers, by SQL
SELECT COUNT(*) AS Total,
       SUM(CASE WHEN Status = 'Completed' THEN 1 ELSE 0 END) AS Completed,
       SUM(CASE WHEN Status <> 'Completed' AND Deadline < GETDATE() THEN 1 ELSE 0 END) AS Overdue
FROM Tasks;

-- 6) Completion percentage per subject
SELECT s.SubjectName, COUNT(*) AS Total,
       SUM(CASE WHEN t.Status='Completed' THEN 1 ELSE 0 END) * 100 / COUNT(*) AS CompletionPercent
FROM Subjects s JOIN Tasks t ON t.SubjectID = s.SubjectID
GROUP BY s.SubjectName;

-- 7) Soft-deleted messages are still in the table
SELECT MessageID, Subject, IsRead, IsDeleted, EmailStatus FROM Messages;

-- 8) Email history (proof that reminders are recorded)
SELECT * FROM EmailNotificationHistory;

-- 9) Show the rules (constraints) and keys
SELECT name, definition FROM sys.check_constraints ORDER BY name;
SELECT name, OBJECT_NAME(parent_object_id) AS TableName, OBJECT_NAME(referenced_object_id) AS ReferencesTable FROM sys.foreign_keys;
SELECT name, OBJECT_NAME(object_id) AS TableName, is_unique FROM sys.indexes WHERE name LIKE 'IX_%' OR name LIKE 'UX_%';
```

**ERD diagram in SSMS:** expand *DeadlineX* -> right-click **Database Diagrams** -> *New Database Diagram* (click Yes if asked to enable) -> select all tables -> Add. SSMS draws the ERD from the foreign keys.

**Show a rule working (try to break it):**
```sql
UPDATE Tasks SET ProgressPercent = 150 WHERE TaskID = 1;      -- fails: CHECK constraint
INSERT INTO Users (FullName, Email, PasswordHash) VALUES ('X','demo@deadlinex.com','x'); -- fails: UNIQUE email
```

## 5. Key code to know (file + one-line explanation)

| File | What to say |
|---|---|
| `backend/db.js` | Creates one connection pool to SQL Server. `query(sql, params)` sends values as parameters, which prevents SQL injection. |
| `backend/middleware/auth.js` | Reads the `Bearer` token, verifies it with `JWT_SECRET`, saves `req.userId`. |
| `backend/routes/auth.js` | Register: validate -> check duplicate email -> `bcrypt.hash` -> INSERT. Login: `bcrypt.compare` -> `jwt.sign` (1 day, 30 days with remember me). |
| `backend/routes/tasks.js` | CRUD. `GET /` builds a WHERE clause from the filters, then uses `OFFSET ... FETCH` for pagination. Sort direction is whitelisted. |
| `backend/routes/dashboard.js` | One query with `SUM(CASE WHEN ...)` computes all five cards. |
| `backend/routes/performance.js` | `GROUP BY` queries for subject, week, on-time vs late. |
| `backend/routes/messages.js` | Soft delete: `UPDATE ... SET IsDeleted = 1`. |
| `backend/services/emailService.js` | Nodemailer `sendMail`; returns `{ok}` or `{ok:false, error}`. |
| `backend/services/reminderService.js` | node-cron every 5 min: finds tasks in the time window, not already reminded, preference enabled; sends; saves history + message. |
| `frontend/src/api.js` | One `fetch` wrapper that adds the token and turns errors into messages. |
| `frontend/src/components/Layout.jsx` | Sidebar + top bar; loads user and unread count once for all pages. |

## 6. Likely viva questions

**Why bcrypt?** It is a slow, salted hash. Even if the database leaks, passwords can't be read. `bcrypt.compare` checks a login without ever decrypting.

**What is a JWT?** A signed token the server gives after login. The browser sends it with each request; the server checks the signature and reads the user id. It expires.

**What is SQL injection and how do you avoid it?** Attackers put SQL into form fields. We never glue text into queries; values go in as `@parameters`.

**How do you stop one student seeing another's data?** Every query has `WHERE UserID = @userId` using the id from the verified token, never an id sent by the browser alone.

**How do you avoid duplicate reminder emails?** Before sending, the query checks `EmailNotificationHistory` for a `Sent` row for that task and type. A filtered unique index enforces it in the database too.

**What if the email fails?** The failure is stored (`DeliveryStatus='Failed'`, `EmailStatus='Failed'`) and shown honestly. It is retried by the next cron run up to 3 times.

**Why soft delete for messages?** Keeps a record for auditing; the student just stops seeing it. It cannot recall an email already in their mailbox.

**Why are statistics not stored in a table?** They can be computed from `Tasks`. Storing them would duplicate data and could become inconsistent (a normalization rule).

**Why no ON DELETE CASCADE?** Several tables point to `Users`, `Tasks`, `Subjects`, which creates multiple cascade paths that SQL Server rejects. Deleting is handled step by step in the route.

**Which index helps most?** `IX_Tasks_User_Deadline (UserID, Deadline)` - used by the task list, dashboard and reminders.

**What happens if the backend is off?** The site cannot load data and no scheduled emails are sent, because the scheduler lives inside the backend.

**How does pagination save time/space?** `OFFSET/FETCH` returns only 10 rows per request instead of the whole table.

## SaaS + Google Classroom (new)
- **Tables added:** `Plans`, `GoogleConnections`; columns `Users.Role/PlanID`, `Tasks.Source/ExternalID`, `Subjects.Source/ExternalID`.
- **Q: How does Classroom connect?** OAuth 2.0 authorization-code flow. Student allows read-only access, we store an encrypted refresh token, then call the Classroom REST API.
- **Q: Why no duplicates?** Filtered unique index `UX_Tasks_External (UserID, ExternalID)`; sync does update-or-insert.
- **Q: Why SaaS?** Many students share one app; each has isolated data (UserID), a plan (Free/Pro/Campus) with usage limits, and an admin console.
- **Q: Is payment real?** No, plan switching is a demo.
- **Q: Security?** bcrypt passwords, JWT, parameterised SQL, encrypted Google tokens, read-only scopes.
