// Admin.jsx - admin console (only users with Role = 'Admin'): platform stats + user list + change plan.
import { useEffect, useState } from 'react';
import { Navigate, useOutletContext } from 'react-router-dom';
import { api } from '../api.js';
import { formatDateTime } from '../utils.js';

export default function Admin() {
  const { user } = useOutletContext();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState({ type: '', text: '' });

  const isAdmin = user && user.Role === 'Admin';

  function loadStats() { api.get('/admin/stats').then(setStats).catch((e) => setNotice({ type: 'error', text: e.message })); }
  function loadUsers() { api.get('/admin/users?q=' + encodeURIComponent(search)).then(setUsers).catch(() => {}); }

  useEffect(() => { if (isAdmin) { loadStats(); api.get('/plans').then(setPlans); } }, [isAdmin]);
  useEffect(() => {
    if (!isAdmin) return;
    const t = setTimeout(loadUsers, 250);
    return () => clearTimeout(t);
  }, [search, isAdmin]);

  if (user && !isAdmin) return <Navigate to="/dashboard" replace />;
  if (!user) return null;

  async function changePlan(u, planId) {
    try {
      await api.put(`/admin/users/${u.UserID}/plan`, { planId });
      setNotice({ type: 'success', text: `Plan of ${u.FullName} updated.` });
      loadUsers();
      loadStats();
    } catch (err) { setNotice({ type: 'error', text: err.message }); }
  }

  const cards = stats ? [
    ['Students', stats.Users], ['New (7 days)', stats.NewUsers7Days], ['Tasks', stats.Tasks],
    ['From Classroom', stats.ClassroomTasks], ['Classroom connected', stats.ClassroomConnections], ['Notes', stats.Notes],
  ] : [];

  return (
    <div>
      <div className="page-head"><div><h1>Admin console</h1><p className="muted">Platform overview and plan management</p></div></div>
      {notice.text && <div className={'alert alert-' + notice.type}>{notice.text}</div>}

      <div className="stat-grid six">
        {cards.map(([label, value]) => (
          <div key={label} className="card stat-card stat-lavender"><strong>{value}</strong><span className="muted">{label}</span></div>
        ))}
      </div>

      {stats && (
        <div className="card">
          <h2>Users per plan</h2>
          <div className="chips">{stats.plans.map((p) => <span key={p.PlanName} className="chip active">{p.PlanName}: {p.Users}</span>)}</div>
        </div>
      )}

      <div className="card">
        <div className="card-head"><h2>Users</h2>
          <input className="mini-search" placeholder="Search name or email" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Name</th><th>Email</th><th>Tasks</th><th>Classroom</th><th>Joined</th><th>Plan</th></tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.UserID}>
                  <td><strong>{u.FullName}</strong>{u.Role === 'Admin' && <> <span className="badge badge-pink">Admin</span></>}</td>
                  <td>{u.Email}</td>
                  <td>{u.TaskCount}</td>
                  <td>{u.ClassroomConnected ? <span className="badge badge-success">Connected</span> : <span className="badge badge-gray">No</span>}</td>
                  <td className="nowrap">{formatDateTime(u.CreatedAt)}</td>
                  <td>
                    <select value={u.PlanID} onChange={(e) => changePlan(u, Number(e.target.value))}>
                      {plans.map((p) => <option key={p.PlanID} value={p.PlanID}>{p.PlanName}</option>)}
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
