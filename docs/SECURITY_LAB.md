# Security Lab - what was done and how to demonstrate it

Run the backend first (`yarn dev` in `backend`). Use `http://localhost:5000` below
(or your ngrok address). In PowerShell use `curl.exe` (not `curl`).

## Where each requirement lives

| Requirement | Where |
|---|---|
| XSS-safe rendering, no `innerHTML` / `dangerouslySetInnerHTML` | all React pages, `components/MarkdownView.jsx` |
| Safe links (`javascript:` blocked) | `frontend/src/validate.js` -> `safeUrl()` |
| Client validation | `Login.jsx`, `Register.jsx`, `ChangePasswordForm.jsx`, `ForgotPassword.jsx`, `TaskFormModal.jsx`, `validate.js` |
| Protected routes + role guard | `App.jsx` (`RequireLogin`, `RequireAdmin`) |
| 401 / 403 handling, full logout | `api.js` (`clearSession`), `Layout.jsx` (`logout`) |
| No secrets in the bundle | only `VITE_API_URL` (a public address) is used |
| bcrypt cost 10 | `routes/auth.js` |
| Auth middleware, 401 | `middleware/auth.js` |
| RBAC + IDOR (403) | `middleware/admin.js`, `middleware/security.js` (`ownerParam`) |
| Server validation (400) | `routes/auth.js` (express-validator), `routes/tasks.js`, `routes/notes.js`, `middleware/security.js` |
| Operator injection blocked | `middleware/security.js` (`blockOperators`) |
| helmet / CORS / rate limit | `server.js` |
| Safe error handler | bottom of `server.js` |
| Parameterised SQL | `db.js` `query()` |
| `.env` ignored, `.env.example` | `.gitignore`, `backend/.env.example` |
| Constraints, unique email, CHECK enums | `database/schema.sql` |
| Least-privilege DB user | `database/least_privilege.sql` |

## The 4 live tests

### 1. XSS and input test
Log in, open Notes, create a note titled `<script>alert('XSS')</script>`.
It appears as plain text and no popup shows. Do the same in a task name.

### 2. Auth and IDOR test
```powershell
# a) no token -> 401
curl.exe -i http://localhost:5000/api/tasks

# b) get a token for user A
curl.exe -s -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"demo@deadlinex.com\",\"password\":\"Demo@1234\"}"

# c) use it on a task id that belongs to ANOTHER user -> 403
curl.exe -i http://localhost:5000/api/tasks/ID_OF_OTHER_USERS_TASK -H "Authorization: Bearer PASTE_TOKEN"

# d) pretend to be another user in the body -> 403
curl.exe -i -X POST http://localhost:5000/api/tasks -H "Authorization: Bearer PASTE_TOKEN" -H "Content-Type: application/json" -d "{\"userId\":999}"

# e) a normal student opens the admin API -> 403
curl.exe -i http://localhost:5000/api/admin/users -H "Authorization: Bearer PASTE_TOKEN"
```
To find another user's task id, run in SSMS: `SELECT TaskID, UserID FROM Tasks;`

### 3. Rate limit and injection test
```powershell
# {"$ne": null} is blocked -> 400
curl.exe -i -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":{\"$ne\":null},\"password\":{\"$ne\":null}}"

# 11 wrong passwords in a row -> the last ones return 429
1..12 | ForEach-Object { curl.exe -s -o NUL -w "%{http_code} " -X POST http://localhost:5000/api/auth/login -H "Content-Type: application/json" -d "{\"email\":\"demo@deadlinex.com\",\"password\":\"wrong$_\"}" }
```
(Restart the backend to reset the 15-minute counter.)

### 4. Database and secrets audit
```sql
SELECT UserID, Email, PasswordHash FROM Users;   -- $2b$10$... salted hashes
```
```powershell
git check-ignore -v backend/.env          # shows the .gitignore rule
git ls-files | Select-String "\.env"      # only .env.example and .env.docker (dummy values)
git log --all --oneline -- backend/.env   # prints nothing: never committed
```
Then run `database/least_privilege.sql` and show `deadlinex_app` is only `db_datareader` + `db_datawriter`.
