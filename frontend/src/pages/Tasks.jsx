// Tasks.jsx - full task management: search, filter, sort, pagination, add, edit, delete, complete.
import { useEffect, useState } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import TaskTable from '../components/TaskTable.jsx';
import TaskFormModal from '../components/TaskFormModal.jsx';
import { TASK_TYPES, DIFFICULTIES } from '../utils.js';

export default function Tasks() {
  const { loadUnread } = useOutletContext();
  const [searchParams, setSearchParams] = useSearchParams();

  const [tasks, setTasks] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editTask, setEditTask] = useState(null);

  // All filter values live in one object
  const [filters, setFilters] = useState({ q: '', subjectId: '', type: '', difficulty: '', status: '', sort: 'asc', page: 1 });

  // Search text / status can arrive from the top search bar or dashboard cards (?q=...&status=...)
  const urlQ = searchParams.get('q') || '';
  const urlStatus = searchParams.get('status') || '';
  useEffect(() => {
    setFilters((f) => (f.q === urlQ && f.status === urlStatus ? f : { ...f, q: urlQ, status: urlStatus, page: 1 }));
  }, [urlQ, urlStatus]);

  // Load the subjects once (for the filter and the form); open form if ?new=1 or ?edit=ID
  useEffect(() => {
    api.get('/subjects').then(setSubjects).catch((err) => setError(err.message));
    if (searchParams.get('new')) setShowForm(true);
    const editId = searchParams.get('edit');
    if (editId) {
      api.get('/tasks/' + editId).then((task) => { setEditTask(task); setShowForm(true); }).catch(() => {});
    }
  }, []);

  // Load tasks whenever a filter changes (small delay while typing)
  function loadTasks() {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => { if (value !== '') params.set(key, value); });
    api.get('/tasks?' + params.toString())
      .then((result) => {
        setTasks(result.tasks);
        setTotal(result.total);
        setTotalPages(result.totalPages);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }
  useEffect(() => {
    const timer = setTimeout(loadTasks, 250);
    return () => clearTimeout(timer);
  }, [filters]);

  function setFilter(name, value) {
    setFilters({ ...filters, [name]: value, page: 1 }); // a new filter always starts from page 1
  }

  function openForm(task) {
    setEditTask(task || null);
    setShowForm(true);
  }
  function closeForm() {
    setShowForm(false);
    setEditTask(null);
    if (searchParams.get('new') || searchParams.get('edit')) {
      const next = new URLSearchParams(searchParams);
      next.delete('new');
      next.delete('edit');
      setSearchParams(next, { replace: true });
    }
  }

  async function completeTask(task) {
    try {
      await api.put(`/tasks/${task.TaskID}/complete`);
      loadTasks();
      loadUnread();
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteTask(task) {
    if (!window.confirm(`Delete the task "${task.TaskName}"? This cannot be undone.`)) return;
    try {
      await api.del('/tasks/' + task.TaskID);
      loadTasks();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Tasks</h1>
          <p className="muted">{total} task(s) found</p>
        </div>
        <button className="btn btn-primary" onClick={() => openForm(null)}>
          <Icon name="plus" size={18} /> Add Task
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="filters">
          <div className="search-box grow">
            <Icon name="search" size={18} />
            <input placeholder="Search by task name or topic" value={filters.q} onChange={(e) => setFilter('q', e.target.value)} />
          </div>
          <select value={filters.subjectId} onChange={(e) => setFilter('subjectId', e.target.value)}>
            <option value="">All subjects</option>
            {subjects.map((s) => <option key={s.SubjectID} value={s.SubjectID}>{s.SubjectName}</option>)}
          </select>
          <select value={filters.type} onChange={(e) => setFilter('type', e.target.value)}>
            <option value="">All types</option>
            {TASK_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
          <select value={filters.difficulty} onChange={(e) => setFilter('difficulty', e.target.value)}>
            <option value="">All difficulties</option>
            {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
          </select>
          <select value={filters.status} onChange={(e) => setFilter('status', e.target.value)}>
            <option value="">All statuses</option>
            <option>Not Started</option>
            <option>In Progress</option>
            <option>Completed</option>
            <option>Pending</option>
            <option>Overdue</option>
          </select>
          <select value={filters.sort} onChange={(e) => setFilter('sort', e.target.value)}>
            <option value="asc">Deadline: earliest first</option>
            <option value="desc">Deadline: latest first</option>
          </select>
        </div>

        {loading ? (
          <p className="muted">Loading tasks...</p>
        ) : tasks.length === 0 ? (
          <div className="empty">
            <Icon name="tasks" size={40} />
            <h3>No tasks found</h3>
            <p className="muted">Try different filters, or add a new task.</p>
          </div>
        ) : (
          <TaskTable tasks={tasks} onEdit={openForm} onDelete={deleteTask} onComplete={completeTask} />
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <button className="btn btn-light" disabled={filters.page <= 1} onClick={() => setFilters({ ...filters, page: filters.page - 1 })}>Previous</button>
            <span>Page {filters.page} of {totalPages}</span>
            <button className="btn btn-light" disabled={filters.page >= totalPages} onClick={() => setFilters({ ...filters, page: filters.page + 1 })}>Next</button>
          </div>
        )}
      </div>

      {showForm && (
        <TaskFormModal
          task={editTask}
          subjects={subjects}
          onClose={closeForm}
          onSaved={() => { closeForm(); loadTasks(); }}
        />
      )}
    </div>
  );
}
