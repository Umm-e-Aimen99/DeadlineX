# DeadlineX SaaS + Google Classroom: Step-by-Step Guide (Windows)

Everything here is **free**. You keep SQL Server + SSMS exactly as before.
Students can still register and log in with **their own email and password**.
Google Classroom is an extra, optional connection **after** login.

---
## What is new in this version
| Feature | Where in the app |
|---|---|
| Google Classroom auto-import (OAuth 2.0) | sidebar -> **Classroom** |
| SaaS plans Free / Pro / Campus with usage limits | sidebar -> **My Plan**, landing page pricing |
| Admin console (users, plans, stats) | sidebar -> **Admin** (admins only) |
| Voice input (speech to text) | mic button in Add Task form |
| Messages show only task info (no email errors) | Messages |
| Docker (one command) | `docker-compose.yml` |

---
## PART 1: Update your database (SSMS)  [5 minutes]
Your tables and data are **kept**. Nothing is dropped.

1. Open SSMS -> connect -> **New Query**.
2. Open `database/schema.sql`, paste everything, make sure the query window is on **master** (the file switches to DeadlineX itself), click **Execute (F5)**.
3. Open `DeadlineX -> Tables`, press F5 (refresh). You should now also see:
   - `dbo.Plans` (3 rows: Free, Pro, Campus)
   - `dbo.GoogleConnections` (empty for now)
   - New columns: `Users.Role`, `Users.PlanID`, `Tasks.Source/ExternalID/ExternalLink`, `Subjects.Source/ExternalID`
4. Check in SSMS:
```sql
USE DeadlineX;
SELECT * FROM Plans;
SELECT UserID, FullName, Email, Role, PlanID FROM Users;
```
5. (Optional demo data + admin user) open `database/sample_data.sql` -> Execute. Creates `demo@deadlinex.com` and `admin@deadlinex.com`, password `Demo@1234`.

### Make YOUR account an admin
```sql
UPDATE Users SET Role = 'Admin', PlanID = 2 WHERE Email = 'your_email@example.com';
```

---
## PART 2: Run the project  [fast test WITHOUT Google]
1. Unzip to `C:\DeadlineX`.
2. In `backend` copy `.env.example` to `.env` and fill your SQL values (same as before). Add/keep these lines:
```
CLASSROOM_MOCK=true
```
3. Two PowerShell windows:
```
cd C:\DeadlineX\backend
yarn install
yarn dev
```
```
cd C:\DeadlineX\frontend
yarn install
yarn dev
```
4. Open http://localhost:5173 -> register/login -> sidebar **Classroom** -> **Connect (demo data)**.
   Fake courses and assignments are imported as tasks (with a green **Classroom** tag). Check in SSMS:
```sql
SELECT TaskID, TaskName, Status, Deadline, Source, ExternalID FROM Tasks WHERE Source = 'Classroom';
SELECT * FROM GoogleConnections;     -- RefreshToken is ENCRYPTED text
```
5. Press **Sync now** again: no duplicates appear (ExternalID is unique per student).

---
## PART 3: Connect REAL Google Classroom  [15 minutes, free]
You do this ONE time as the developer.

1. Go to https://console.cloud.google.com and sign in with any Google account.
2. Top bar -> project list -> **New project** -> name `DeadlineX` -> Create.
3. Menu -> **APIs & Services -> Library** -> search **Google Classroom API** -> **Enable**.
4. Menu -> **Google Auth Platform** (OAuth consent screen) -> **Get started**:
   - App name: `DeadlineX`, support email: yours
   - Audience: **External**
   - Contact email: yours -> Finish.
5. **Data Access -> Add or remove scopes** -> add these two and Save:
   - `.../auth/classroom.courses.readonly`
   - `.../auth/classroom.coursework.me.readonly`
   (`openid` and `email` are already included.)
6. **Audience -> Test users -> Add users** -> add the Gmail address of **every student who will try it** (including yours). Up to 100. While the app is in *Testing* only these people can connect.
7. **Clients -> Create client** -> type **Web application** -> name `DeadlineX web`.
   - Authorised redirect URI: `http://localhost:5000/api/classroom/callback`  (exactly this)
   - Create -> copy **Client ID** and **Client secret**.
8. Put them in `backend\.env` (keep secrets ONLY here, never in chat or GitHub):
```
GOOGLE_CLIENT_ID=paste_client_id_here
GOOGLE_CLIENT_SECRET=paste_client_secret_here
GOOGLE_REDIRECT_URI=http://localhost:5000/api/classroom/callback
CLASSROOM_MOCK=false
```
9. **Restart the backend** (Ctrl+C, then `yarn dev`). nodemon does not reload `.env`.

### How to test with real Classroom data
`studentId=me` only returns classes where the account is a **student**, so you need two accounts:
1. Teacher account (any Gmail) -> https://classroom.google.com -> **+ Create class**.
2. In the class -> People -> invite the **student Gmail** (the one you added as Test user) -> accept it as the student.
3. Teacher -> Classwork -> Create -> Assignment with a **due date and time** -> Assign.
4. In DeadlineX (logged in as the student, with email + password) -> **Classroom -> Connect Google Classroom** -> choose the student Gmail -> Allow.
   You will see "Google hasn't verified this app": click **Advanced -> Go to DeadlineX (unsafe)**. This is normal for a student project in Testing mode.
5. The assignment appears in **Tasks** within seconds. Turn it in on Classroom, press **Sync now**: it becomes Completed.

### Important limits you should know (and tell your sir)
- In *Testing* mode Google expires the refresh token after **7 days**. DeadlineX shows **Reconnect needed**; one click fixes it. Publishing the app needs Google verification (outside this project).
- Some university Google Workspace accounts block unverified apps by admin policy. Use a personal Gmail for the demo, or keep `CLASSROOM_MOCK=true` as a backup.
- Only assignments **with a due date** are imported (DeadlineX needs a deadline). Work due more than 30 days ago is ignored.

---
## PART 4: Show the SaaS part
- **Landing page** shows the pricing (data comes from the `Plans` table).
- **My Plan**: usage bars. Free allows 8 subjects / 40 tasks / 15 notes. Try adding more: the server answers "Your Free plan allows only 40 tasks. Upgrade...".
- Switch to **Pro** (demo, no payment): limits disappear and Classroom auto-syncs every 30 minutes in the background.
- **Admin**: user list, users per plan, change a student's plan.

Useful SQL for the viva:
```sql
SELECT u.FullName, p.PlanName, p.MaxTasks FROM Users u JOIN Plans p ON p.PlanID = u.PlanID;
SELECT PlanName, COUNT(*) AS Students FROM Users u JOIN Plans p ON p.PlanID = u.PlanID GROUP BY PlanName;
SELECT s.SubjectName, COUNT(t.TaskID) AS Tasks FROM Subjects s LEFT JOIN Tasks t ON t.SubjectID = s.SubjectID WHERE s.Source = 'Classroom' GROUP BY s.SubjectName;
```

---
## PART 5: Docker (optional deployment)
Install Docker Desktop (free), then in the project folder:
```
docker compose up --build
```
Open http://localhost:8080. SQL Server runs inside Docker (SSMS: server `localhost,1433`, login `sa`, password `DeadlineX_Pass123!`). Docker uses `CLASSROOM_MOCK=true`; edit `backend/.env.docker` for real Google and add `http://localhost:5000/api/classroom/callback`.
Vercel cannot host this Express backend + cron jobs, so Docker is the correct deployment for this project.

---
## HOW IT WORKS (for the viva)
1. Student logs in with **email + password** (bcrypt + JWT). Nothing changes here.
2. **Classroom -> Connect**: backend builds a Google consent URL (OAuth 2.0). Google asks the student to allow **read-only** access.
3. Google redirects to `/api/classroom/callback?code=...`. Backend exchanges the code for a **refresh token**, encrypts it (AES-256-GCM) and stores it in `GoogleConnections`.
4. **Sync** (`services/googleClassroom.js`): refresh token -> access token -> Classroom API `courses` -> `courseWork` -> `studentSubmissions`.
5. Each course becomes a **Subject**, each assignment a **Task** (`Source='Classroom'`, `ExternalID` = Google id). A unique index on `(UserID, ExternalID)` makes repeated syncs safe. TURNED_IN / RETURNED = Completed.
6. Sync runs: on login, on **Sync now**, and every 30 min for Pro/Campus (node-cron).
7. Plans: `Users.PlanID -> Plans`. `services/planService.js` checks the limit before every insert; Classroom import respects it too.

| File | Job |
|---|---|
| `backend/services/googleClassroom.js` | OAuth + Classroom API + save to SQL |
| `backend/routes/classroom.js` | connect / callback / sync / disconnect |
| `backend/services/planService.js` | plan limits |
| `backend/routes/plans.js`, `admin.js` | plans + admin |
| `backend/services/classroomScheduler.js` | 30-minute background sync |
| `frontend/src/pages/Classroom.jsx, Plan.jsx, Admin.jsx` | new screens |
| `frontend/src/components/VoiceButton.jsx` | speech to text (Web Speech API, Chrome/Edge) |

## Troubleshooting
| Message | Fix |
|---|---|
| `Google is not set up yet` | Part 3 step 8, then restart backend |
| `Error 400: redirect_uri_mismatch` | Redirect URI in Google Console must be exactly `http://localhost:5000/api/classroom/callback` |
| `Access blocked: app has not completed verification` | Add the student Gmail under Test users (step 6) |
| Imported 0 tasks | Account must be a **student** in a class, assignment needs a due date |
| `Google did not return a refresh token` | https://myaccount.google.com/permissions -> remove DeadlineX -> connect again |
| `Invalid column name 'Role'` | Run `database/schema.sql` again (Part 1) |
| Mic button missing | Use Chrome or Edge |
| Reminder emails | Optional. The app works fully without email. |
