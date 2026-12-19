> **NEW (SaaS + Google Classroom version): read `SETUP_GUIDE.md` first.**

# DeadlineX - Plan, Track, Achieve

Student productivity app: subjects, tasks, notes, performance charts, inbox and **real email reminders**.

**Stack:** React + Vite · Node.js + Express · Microsoft SQL Server (`mssql`) · Nodemailer (SMTP) · node-cron · bcrypt + JWT · Recharts · Yarn

---

## 1. Folder structure

```
DeadlineX/
├── database/
│   ├── schema.sql        <- creates the database + all tables (safe to re-run)
│   ├── migration.sql     <- ONLY for an older database that already has data
│   └── sample_data.sql   <- demo student with subjects, tasks, notes
├── backend/
│   ├── server.js                 <- starts Express, mounts routes, starts scheduler
│   ├── db.js                     <- SQL Server connection (+ query helper)
│   ├── .env.example              <- copy to .env and fill in
│   ├── middleware/auth.js        <- checks the JWT, protects private routes
│   ├── routes/                   <- one file per feature
│   │   ├── auth.js  profile.js  subjects.js  tasks.js  notes.js  shared.js
│   │   └── dashboard.js  performance.js  messages.js  settings.js
│   ├── services/
│   │   ├── emailService.js         <- Nodemailer / SMTP
│   │   ├── notificationService.js  <- send email + save Messages + history
│   │   ├── reminderService.js      <- node-cron scheduled reminders
│   │   └── statsService.js
│   ├── utils/validation.js
│   └── scripts/setupDatabase.js    <- optional: run the .sql files from the terminal
├── frontend/
│   ├── index.html  vite.config.js (proxies /api to port 5000)
│   └── src/
│       ├── main.jsx  App.jsx  api.js  utils.js  styles.css
│       ├── components/   Layout, Sidebar, Topbar, Modal, TaskTable, TaskFormModal, ...
│       └── pages/        Landing, Register, Login, ForgotPassword, Dashboard, Subjects,
│                         Tasks, Notes, Performance, Messages, Profile, Settings, SharedNote
├── docs/VIVA_NOTES.md   <- ERD, architecture, viva questions, live database demo script
└── package.json         <- helper scripts (yarn backend / yarn frontend)
```

---

## 2. Step-by-step: run it on your Windows PC (PowerShell)

### Step A - Prepare SQL Server (one time)

1. Open **SSMS** and connect (Windows Authentication). Note the *Server name* (e.g. `localhost` or `.\SQLEXPRESS`).
2. **Turn on SQL login:** right-click the server -> **Properties** -> **Security** -> choose **SQL Server and Windows Authentication mode** -> OK.
3. **Create a login for the app.** New Query -> run (change the password):
   ```sql
   CREATE LOGIN deadlinex_user WITH PASSWORD = 'Str0ng!Pass123', CHECK_POLICY = OFF;
   ALTER SERVER ROLE sysadmin ADD MEMBER deadlinex_user;   -- fine for a local student project
   ```
4. **Enable TCP/IP:** open **SQL Server Configuration Manager** -> *SQL Server Network Configuration* -> *Protocols for ...* -> **TCP/IP -> Enable**.
   - If you use `SQLEXPRESS`: right-click TCP/IP -> Properties -> **IP Addresses** tab -> scroll to **IPAll**: clear *TCP Dynamic Ports*, set **TCP Port = 1433**.
5. **Restart the SQL Server service** (Configuration Manager -> *SQL Server Services* -> right-click your server -> Restart). Do this after steps 2 and 4.

### Step B - Install the project

```powershell
cd DeadlineX
yarn install-all
copy backend\.env.example backend\.env
notepad backend\.env
```
Fill in `backend\.env`:

| Setting | Value |
|---|---|
| `JWT_SECRET` | any long random text |
| `DB_SERVER` | `localhost` |
| `DB_PORT` | `1433` (leave `DB_INSTANCE` empty) |
| `DB_USER` / `DB_PASSWORD` | `deadlinex_user` / the password from step A3 |
| `SMTP_*` | see section 3 |

### Step C - Create the database tables (choose ONE way)

**Way 1 - in SSMS (best for your viva, you can show it live):**
File -> Open -> `database\schema.sql` -> **Execute (F5)**. Then optionally open and run `database\sample_data.sql`.
Refresh *Databases -> DeadlineX -> Tables*. You will see 9 tables.

**Way 2 - from the terminal:**
```powershell
yarn setup-db     # creates DeadlineX + tables
yarn seed         # same, plus the demo data
```

> **Already have an older DeadlineX database with data?** Run `migration.sql` first, then `schema.sql`. Nothing is dropped or deleted.

### Step D - Start the app (two PowerShell windows)

```powershell
# Window 1 - backend (also starts the reminder scheduler)
cd DeadlineX
yarn backend

# Window 2 - frontend
cd DeadlineX
yarn frontend
```

- Open **http://localhost:5173**
- Check the database connection: **http://localhost:5000/api/health** must show `"status":"ok"` and the table count.
- Demo login (if you ran the sample data): `demo@deadlinex.com` / `Demo@1234`

In the backend window you should see `Connected to SQL Server database: DeadlineX` and `Reminder scheduler started`.

### Troubleshooting the connection

| Message | Fix |
|---|---|
| `Failed to connect to localhost:1433` | TCP/IP not enabled, wrong port, or service not restarted (Step A4-A5) |
| `Login failed for user` | SQL login mode not enabled (A2) or wrong `DB_USER`/`DB_PASSWORD` |
| `Cannot open database "DeadlineX"` | Run `schema.sql` first (Step C) |
| Named instance | Set `DB_INSTANCE=SQLEXPRESS` and start the **SQL Server Browser** service, or use the static port 1433 trick above |
| `self-signed certificate` | Keep `DB_TRUST_CERT=true` |

---

## 3. Email (SMTP) setup - emails are REAL

Gmail example (recommended for the demo):

1. Google Account -> **Security** -> turn on **2-Step Verification**.
2. Open **https://myaccount.google.com/apppasswords**, create an app password named "DeadlineX". You get 16 letters.
3. In `backend\.env`:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=yourname@gmail.com
   SMTP_PASS=abcdefghijklmnop        (the 16 letters, no spaces)
   EMAIL_FROM="DeadlineX <yourname@gmail.com>"
   ```
4. Restart the backend. Log in -> **Settings -> Send test email**.

How honest delivery is reported:
- If the SMTP server accepts the email, Settings shows success and the Messages page records **Email sent**.
- If it fails (wrong password, no internet, SMTP not set), Settings shows the **real error**, and Messages records **Email failed**. There is never a fake success.
- "Sent" means the SMTP server accepted it. Check your inbox and spam folder.

**The backend must be running** (`yarn backend`) for scheduled emails to go out. The scheduler checks SQL Server every 5 minutes (`REMINDER_CRON` in `.env`). If the backend is stopped, no reminders are sent.

Reminder rules (all checked against real deadlines and the student's preferences):
- **24 hours** - task due within the next 24 hours.
- **1 hour** - task due within the next hour.
- **Overdue** - task passed its deadline in the last 7 days.
- **Completion** - optional, off by default.
- Each reminder type is sent **once per task** (enforced by `EmailNotificationHistory` and a unique index). If a task's deadline is edited, its reminders reset. A failed send is retried at most 3 times.

Quick demo: Settings -> **Check my reminders now** runs the same check immediately. Create a task due in 30 minutes, press it, then open Messages.

---

## 4. Testing checklist

| # | Test | Expected |
|---|---|---|
| 1 | Register a student (try the same email twice) | Success, then "already registered" |
| 2 | Log in, wrong password, then correct | Error, then dashboard |
| 3 | Dashboard numbers vs `SELECT * FROM Tasks` in SSMS | They match |
| 4 | Add / edit / delete a subject | Row appears / changes / disappears in `Subjects` |
| 5 | Delete a subject that has tasks | Blocked with a message |
| 6 | Add task, edit, **Mark completed**, delete | `Status`, `ProgressPercent`, `CompletedAt` change in SSMS |
| 7 | Tasks page: search, filter, sort, pagination | Results change (SQL does the filtering) |
| 8 | Notes: create, format, search, favorite | Saved in `Notes` |
| 9 | Share a note, open the link in a private window, disable sharing | Readable, then "not shared" |
| 10 | Performance page | Charts match your tasks |
| 11 | Settings -> Send test email | Email arrives, Messages shows "Email sent" |
| 12 | Break `SMTP_PASS`, send test again | Real error shown, Messages shows "Email failed" |
| 13 | Messages: read, select several, delete, delete all | `IsDeleted = 1` in SQL, rows still exist |
| 14 | Sidebar unread badge | Drops as you read messages |
| 15 | Register a 2nd student; try opening student 1's data | Not visible (every query filters on `UserID`) |
| 16 | Resize the browser to phone width | Sidebar becomes a hamburger menu |

---

## 5. Decisions worth knowing

- **Extra columns** added to your table list so features work: `Subjects.Description`, `Tasks.TaskNotes`, `Notes.Tags`, `NotificationPreferences.CompletionEmailEnabled`; plus one extra table `PasswordResets` for "Forgot password".
- **Task deadline** is one `DATETIME2` column (date + time together). Dates use the local time of your PC; SQL Server and Node run on the same laptop, so they agree.
- **Priority** column in the task table is derived from difficulty (Hard = High, Medium = Medium, Easy = Low). No extra column needed.
- **Profile picture:** initials only (no image upload), to keep the database light.
- **Note formatting** uses simple text marks (`**bold**`, `*italic*`, `## heading`, `- bullet`, `1. numbered`) with toolbar buttons and a safe preview. No HTML is stored, so shared notes cannot run scripts.
- **No foreign-key cascades.** Deleting is done explicitly in the route code, so you can explain each step.
- **Messages deletion is soft** (`IsDeleted = 1`) and the UI says it does not recall delivered emails.
