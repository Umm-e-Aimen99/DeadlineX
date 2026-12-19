// Settings.jsx - theme, email notification preferences, test email, password, logout.
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import ChangePasswordForm from '../components/ChangePasswordForm.jsx';

export default function Settings() {
  const { user, theme, toggleTheme, logout, loadUnread } = useOutletContext();
  const [prefs, setPrefs] = useState(null);
  const [saveMsg, setSaveMsg] = useState({ type: '', text: '' });
  const [emailMsg, setEmailMsg] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.get('/settings/preferences')
      .then((data) => setPrefs({
        emailEnabled: Boolean(data.EmailEnabled),
        reminder24Hours: Boolean(data.Reminder24Hours),
        reminder1Hour: Boolean(data.Reminder1Hour),
        overdueEmailEnabled: Boolean(data.OverdueEmailEnabled),
        completionEmailEnabled: Boolean(data.CompletionEmailEnabled),
        smtpConfigured: data.smtpConfigured,
      }))
      .catch((err) => setSaveMsg({ type: 'error', text: err.message }));
  }, []);

  function toggle(name) {
    setPrefs({ ...prefs, [name]: !prefs[name] });
  }

  async function savePrefs() {
    try {
      const data = await api.put('/settings/preferences', prefs);
      setSaveMsg({ type: 'success', text: data.message });
    } catch (err) {
      setSaveMsg({ type: 'error', text: err.message });
    }
  }

  // Sends a REAL email. We show exactly what the server answers (success OR failure).
  async function sendTestEmail() {
    setBusy(true);
    setEmailMsg({ type: '', text: '' });
    try {
      const data = await api.post('/settings/test-email');
      setEmailMsg({ type: 'success', text: data.message });
    } catch (err) {
      setEmailMsg({ type: 'error', text: err.message });
    }
    setBusy(false);
    loadUnread();
  }

  async function runReminders() {
    setBusy(true);
    setEmailMsg({ type: '', text: '' });
    try {
      const data = await api.post('/settings/run-reminders');
      setEmailMsg({ type: data.failed > 0 ? 'error' : 'success', text: data.message });
    } catch (err) {
      setEmailMsg({ type: 'error', text: err.message });
    }
    setBusy(false);
    loadUnread();
  }

  const options = [
    ['emailEnabled', 'Email notifications', 'Master switch. Turn off to receive no emails at all.'],
    ['reminder24Hours', 'Reminder 24 hours before a deadline', 'One email when a task is due within 24 hours.'],
    ['reminder1Hour', 'Reminder 1 hour before a deadline', 'One more email when only 1 hour is left.'],
    ['overdueEmailEnabled', 'Overdue task email', 'An email when a task passes its deadline.'],
    ['completionEmailEnabled', 'Task completion confirmation', 'An email when you mark a task as completed.'],
  ];

  return (
    <div>
      <div className="page-head"><div><h1>Settings</h1><p className="muted">Manage your account and notifications</p></div></div>

      <div className="settings-grid">
        <section className="card">
          <h2>Account</h2>
          <p className="small muted">Logged in as</p>
          <p><strong>{user ? user.FullName : '...'}</strong><br />{user && user.Email}</p>
          <button className="btn btn-light" onClick={logout}><Icon name="logout" size={16} /> Logout</button>
        </section>

        <section className="card">
          <h2>Appearance</h2>
          <p className="small muted">Choose a light or dark theme. It is saved in this browser.</p>
          <button className="btn btn-light" onClick={toggleTheme}>
            <Icon name={theme === 'light' ? 'moon' : 'sun'} size={16} /> Switch to {theme === 'light' ? 'dark' : 'light'} theme
          </button>
        </section>

        <section className="card span-2">
          <h2>Email notifications</h2>
          {prefs && !prefs.smtpConfigured && (
            <div className="alert alert-error">
              SMTP is not configured on the server, so emails cannot be sent. Fill the SMTP_* values in backend/.env and restart the backend.
            </div>
          )}
          {saveMsg.text && <div className={'alert alert-' + saveMsg.type}>{saveMsg.text}</div>}

          {prefs && (
            <ul className="switch-list">
              {options.map(([name, title, text]) => (
                <li key={name}>
                  <div><strong>{title}</strong><div className="muted small">{text}</div></div>
                  <label className="switch">
                    <input type="checkbox" checked={prefs[name]} onChange={() => toggle(name)} />
                    <span className="slider" />
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className="form-actions">
            <button className="btn btn-primary" onClick={savePrefs}>Save notification settings</button>
          </div>

          <hr />
          <h3>Test your email setup</h3>
          <p className="small muted">
            The backend must be running for scheduled emails to be sent (it checks deadlines every 5 minutes).
          </p>
          {emailMsg.text && <div className={'alert alert-' + emailMsg.type}>{emailMsg.text}</div>}
          <div className="form-actions left">
            <button className="btn btn-light" onClick={sendTestEmail} disabled={busy}><Icon name="messages" size={16} /> Send test email</button>
            <button className="btn btn-light" onClick={runReminders} disabled={busy}><Icon name="bell" size={16} /> Check my reminders now</button>
          </div>
        </section>

        <section className="card span-2">
          <h2>Change password</h2>
          <ChangePasswordForm />
        </section>
      </div>
    </div>
  );
}
