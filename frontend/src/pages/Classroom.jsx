// Classroom.jsx - connect Google Classroom, see sync status, "Sync now", disconnect.
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { safeUrl } from '../validate.js';
import Icon from '../components/Icon.jsx';
import { formatDateTime } from '../utils.js';

export default function Classroom() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState(null);
  const [notice, setNotice] = useState({ type: '', text: '' });
  const [busy, setBusy] = useState(false);

  function load() {
    api.get('/classroom/status').then(setStatus).catch((err) => setNotice({ type: 'error', text: err.message }));
  }

  useEffect(() => {
    // Google sends the student back here with ?connected=1 or ?error=...
    if (params.get('connected')) setNotice({ type: 'success', text: 'Google Classroom connected! Your tasks are being imported.' });
    if (params.get('error')) setNotice({ type: 'error', text: params.get('error') });
    if (params.get('connected') || params.get('error')) setParams({}, { replace: true });
    load();
    // the first import runs in the background: look again after a few seconds
    const timer = params.get('connected') ? setTimeout(load, 4000) : null;
    return () => timer && clearTimeout(timer);
  }, []);

  async function connect() {
    setBusy(true);
    try {
      const data = await api.post('/classroom/connect');
      window.location.href = safeUrl(data.url); // go to Google (or straight back in demo mode)
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
      setBusy(false);
    }
  }

  async function syncNow() {
    setBusy(true);
    setNotice({ type: '', text: '' });
    try {
      const data = await api.post('/classroom/sync');
      setNotice({ type: 'success', text: data.message });
      load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
    setBusy(false);
  }

  async function disconnect() {
    if (!window.confirm('Disconnect Google Classroom? Tasks already imported will stay.')) return;
    try {
      const data = await api.del('/classroom');
      setNotice({ type: 'success', text: data.message });
      load();
    } catch (err) {
      setNotice({ type: 'error', text: err.message });
    }
  }

  const conn = status && status.connection;
  const needsReconnect = conn && conn.LastSyncStatus && conn.LastSyncStatus.startsWith('Reconnect needed');

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Google Classroom</h1>
          <p className="muted">Your Classroom assignments appear in DeadlineX automatically</p>
        </div>
      </div>

      {notice.text && <div className={'alert alert-' + notice.type}>{notice.text}</div>}

      {!status ? (
        <div className="card"><p className="muted">Loading...</p></div>
      ) : !conn ? (
        <div className="card center-card">
          <span className="feature-icon big"><Icon name="classroom" size={30} /></span>
          <h2>Connect your Google Classroom</h2>
          <p className="muted">
            Sign in with Google once. DeadlineX will read your courses and assignments (read-only)
            and add them as tasks with the correct deadlines. It never changes anything in Classroom.
          </p>
          {status.mock && <div className="alert alert-success">Demo mode is ON: fake Classroom data will be imported.</div>}
          <button className="btn btn-primary btn-lg" onClick={connect} disabled={busy}>
            {busy ? 'Please wait...' : status.mock ? 'Connect (demo data)' : 'Connect Google Classroom'}
          </button>
          <p className="muted small">You can still add your own tasks by hand at any time.</p>
        </div>
      ) : (
        <>
          <div className="stat-grid three">
            <div className="card stat-card stat-lavender"><span className="stat-icon"><Icon name="classroom" /></span>
              <strong>{status.importedTasks}</strong><span className="muted">Tasks from Classroom</span></div>
            <div className="card stat-card stat-green"><span className="stat-icon"><Icon name="checkCircle" /></span>
              <strong>{status.importedDone}</strong><span className="muted">Already turned in</span></div>
            <div className="card stat-card stat-peach"><span className="stat-icon"><Icon name="clock" /></span>
              <strong>{status.importedTasks - status.importedDone}</strong><span className="muted">Still to do</span></div>
          </div>

          <div className="card">
            <div className="card-head"><h2>Connection</h2>
              <span className={'badge ' + (needsReconnect ? 'badge-danger' : 'badge-success')}>{needsReconnect ? 'Reconnect needed' : 'Connected'}</span>
            </div>
            <ul className="plain-list">
              <li><span>Google account</span><strong>{conn.GoogleEmail}</strong></li>
              <li><span>Connected on</span><strong>{formatDateTime(conn.ConnectedAt)}</strong></li>
              <li><span>Last sync</span><strong>{conn.LastSyncAt ? formatDateTime(conn.LastSyncAt) : 'Not yet'}</strong></li>
              <li><span>Result</span><strong>{conn.LastSyncStatus || 'Waiting for first sync...'}</strong></li>
            </ul>
            <div className="form-actions left">
              {needsReconnect
                ? <button className="btn btn-primary" onClick={connect} disabled={busy}>Reconnect Google</button>
                : <button className="btn btn-primary" onClick={syncNow} disabled={busy}><Icon name="refresh" size={16} /> {busy ? 'Syncing...' : 'Sync now'}</button>}
              <Link to="/tasks" className="btn btn-light">View tasks</Link>
              <button className="btn btn-danger-light" onClick={disconnect}>Disconnect</button>
            </div>
          </div>

          <div className="card">
            <h2>How syncing works</h2>
            <ul className="plain-list">
              <li><span>When you log in</span><strong>New work is fetched automatically</strong></li>
              <li><span>Pro / Campus plan</span><strong>Also every 30 minutes in the background</strong></li>
              <li><span>Turned in on Classroom</span><strong>Marked Completed here</strong></li>
              <li><span>No due date in Classroom</span><strong>Skipped (DeadlineX needs a deadline)</strong></li>
            </ul>
          </div>
        </>
      )}
    </div>
  );
}
