// Dashboard.jsx - welcome banner, statistics, performance, tasks, upcoming deadlines.
// All numbers come from the backend (/api/dashboard), which reads them from SQL Server.
import { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer } from 'recharts';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import Illustration from '../components/Illustration.jsx';
import CircularProgress from '../components/CircularProgress.jsx';
import TaskTable from '../components/TaskTable.jsx';
import TaskFormModal from '../components/TaskFormModal.jsx';
import { formatDateTime, timeRemaining } from '../utils.js';

const QUOTES = [
  'Small steps every day lead to big results.',
  'Start now. Perfect is the enemy of done.',
  'Discipline is choosing what you want most over what you want now.',
  'A deadline is just a promise you made to your future self.',
  'Focus on progress, not perfection.',
];

export default function Dashboard() {
  const { user, loadUnread } = useOutletContext();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [statusFilter, setStatusFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [error, setError] = useState('');
  const [classroom, setClassroom] = useState(null); // Classroom connection status

  function loadDashboard() {
    api.get('/dashboard').then(setData).catch((err) => setError(err.message));
  }
  function loadTasks() {
    api.get('/tasks?pageSize=5&status=' + encodeURIComponent(statusFilter))
      .then((result) => setTasks(result.tasks))
      .catch((err) => setError(err.message));
  }

  useEffect(loadDashboard, []);
  useEffect(() => { api.get('/classroom/status').then(setClassroom).catch(() => {}); }, []);
  useEffect(loadTasks, [statusFilter]);

  function reloadAll() {
    loadDashboard();
    loadTasks();
    loadUnread();
  }

  // The form needs the list of subjects
  async function openForm(task) {
    try {
      setSubjects(await api.get('/subjects'));
      setEditTask(task || null);
      setShowForm(true);
    } catch (err) {
      setError(err.message);
    }
  }

  async function completeTask(task) {
    try {
      await api.put(`/tasks/${task.TaskID}/complete`);
      reloadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete the task "${task.TaskName}"? This cannot be undone.`)) return;
    try {
      await api.del('/tasks/' + task.TaskID);
      reloadAll();
    } catch (err) {
      setError(err.message);
    }
  }

  const firstName = user ? user.FullName.split(' ')[0] : '';
  const quote = QUOTES[new Date().getDate() % QUOTES.length];
  const stats = data ? data.stats : null;

  const statCards = stats && [
    { label: 'Total Tasks', value: stats.total, icon: 'tasks', color: 'lavender', link: '/tasks' },
    { label: 'Completed', value: stats.completed, icon: 'checkCircle', color: 'green', link: '/tasks?status=Completed' },
    { label: 'Pending', value: stats.pending, icon: 'clock', color: 'peach', link: '/tasks?status=Pending' },
    { label: 'Overdue', value: stats.overdue, icon: 'alert', color: 'red', link: '/tasks?status=Overdue' },
    { label: 'Due Today', value: stats.dueToday, icon: 'calendar', color: 'pink', link: '/tasks' },
  ];

  return (
    <div>
      {error && <div className="alert alert-error">{error}</div>}

      <div className="dash-grid">
        {/* ---------- Left / main column ---------- */}
        <div className="dash-main">
          {classroom && !classroom.connection && (
            <div className="alert alert-success row-between">
              <span><strong>New:</strong> connect Google Classroom and your assignments are added automatically.</span>
              <Link to="/classroom" className="btn btn-primary">Connect now</Link>
            </div>
          )}
          <section className="banner">
            <div className="banner-text">
              <h1>Welcome back, {firstName}!</h1>
              <p>
                {stats && stats.dueToday > 0
                  ? `You have ${stats.dueToday} task(s) due today. You can do it!`
                  : 'Plan your day, track your tasks and achieve your goals.'}
              </p>
              <button className="btn btn-white" onClick={() => openForm(null)}>
                <Icon name="plus" size={18} /> Add New Task
              </button>
            </div>
            <div className="banner-art"><Illustration size={210} /></div>
          </section>

          <section className="stat-grid">
            {statCards
              ? statCards.map((card) => (
                  <Link to={card.link} key={card.label} className={'stat-card stat-' + card.color}>
                    <span className="stat-icon"><Icon name={card.icon} /></span>
                    <strong>{card.value}</strong>
                    <span>{card.label}</span>
                  </Link>
                ))
              : <p className="muted">Loading...</p>}
          </section>

          <section className="card">
            <div className="card-head"><h2>Performance</h2><Link to="/performance" className="link">View details</Link></div>
            {data && (
              <div className="perf-row">
                <CircularProgress percent={stats.completionPercent} />
                <div className="perf-chart">
                  <p className="muted small">Tasks completed in the last 7 days</p>
                  <ResponsiveContainer width="100%" height={170}>
                    <LineChart data={data.daily} margin={{ top: 8, right: 12, left: -24, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--muted)' }} />
                      <Tooltip />
                      <Line type="monotone" dataKey="completed" name="Completed" stroke="#7729E8" strokeWidth={3} dot={{ r: 4, fill: '#D936B5' }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            )}
          </section>

          <section className="card">
            <div className="card-head">
              <h2>My Tasks</h2>
              <div className="chips">
                {[['', 'All'], ['Not Started', 'Not Started'], ['In Progress', 'In Progress'], ['Completed', 'Completed'], ['Overdue', 'Overdue']].map(([value, label]) => (
                  <button key={label} className={'chip' + (statusFilter === value ? ' active' : '')} onClick={() => setStatusFilter(value)}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
            {tasks.length === 0 ? (
              <div className="empty small-empty">
                <p>No tasks here yet.</p>
                <button className="btn btn-primary" onClick={() => openForm(null)}>Add a task</button>
              </div>
            ) : (
              <TaskTable tasks={tasks} onEdit={openForm} onDelete={deleteTask} onComplete={completeTask} />
            )}
            <div className="card-foot"><Link to="/tasks" className="link">See all tasks</Link></div>
          </section>
        </div>

        {/* ---------- Right column ---------- */}
        <div className="dash-side">
          <section className="card">
            <h2>Quick Actions</h2>
            <div className="quick-grid">
              <button className="quick" onClick={() => openForm(null)}><Icon name="plus" /> Add Task</button>
              <button className="quick" onClick={() => navigate('/subjects')}><Icon name="subjects" /> Add Subject</button>
              <button className="quick" onClick={() => navigate('/notes')}><Icon name="notes" /> New Note</button>
              <button className="quick" onClick={() => navigate('/performance')}><Icon name="performance" /> Reports</button>
            </div>
          </section>

          <section className="card">
            <h2>Upcoming Deadlines</h2>
            {data && data.upcoming.length === 0 && <p className="muted">No upcoming deadlines. Enjoy!</p>}
            <ul className="deadline-list">
              {data && data.upcoming.map((task) => (
                <li key={task.TaskID}>
                  <span className="deadline-dot"><Icon name="calendar" size={16} /></span>
                  <div>
                    <strong>{task.TaskName}</strong>
                    <div className="muted small">{task.SubjectName} - {formatDateTime(task.Deadline)}</div>
                    <div className="small text-purple">{timeRemaining({ ...task, Status: 'Pending' })}</div>
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card motivation">
            <Icon name="target" size={28} />
            <h3>Keep going!</h3>
            <p>"{quote}"</p>
            {stats && <span className="small">You completed {stats.completionPercent}% of your tasks.</span>}
          </section>
        </div>
      </div>

      {showForm && (
        <TaskFormModal
          task={editTask}
          subjects={subjects}
          onClose={() => setShowForm(false)}
          onSaved={() => { setShowForm(false); reloadAll(); }}
        />
      )}
    </div>
  );
}
