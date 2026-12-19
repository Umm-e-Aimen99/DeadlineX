// Subjects.jsx - add, edit, delete, search subjects and view the tasks of each subject.
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import Modal from '../components/Modal.jsx';
import { StatusBadge } from '../components/StatusBadge.jsx';
import { formatDateTime } from '../utils.js';

const emptyForm = { subjectName: '', subjectCode: '', semester: 1, teacherName: '', description: '' };

export default function Subjects() {
  const [subjects, setSubjects] = useState([]);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [formError, setFormError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [viewing, setViewing] = useState(null); // subject whose tasks are shown
  const [viewTasks, setViewTasks] = useState([]);

  function loadSubjects() {
    api.get('/subjects?q=' + encodeURIComponent(search))
      .then(setSubjects)
      .catch((err) => setError(err.message));
  }
  useEffect(() => {
    const timer = setTimeout(loadSubjects, 250);
    return () => clearTimeout(timer);
  }, [search]);

  function openAdd() {
    setEditingId(null);
    setForm(emptyForm);
    setFormError('');
    setShowForm(true);
  }
  function openEdit(subject) {
    setEditingId(subject.SubjectID);
    setForm({
      subjectName: subject.SubjectName,
      subjectCode: subject.SubjectCode,
      semester: subject.Semester,
      teacherName: subject.TeacherName || '',
      description: subject.Description || '',
    });
    setFormError('');
    setShowForm(true);
  }

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (!form.subjectName.trim()) return setFormError('Subject name is required.');
    if (!form.subjectCode.trim()) return setFormError('Subject code is required.');
    try {
      if (editingId) await api.put('/subjects/' + editingId, form);
      else await api.post('/subjects', form);
      setShowForm(false);
      loadSubjects();
    } catch (err) {
      setFormError(err.message);
    }
  }

  async function deleteSubject(subject) {
    if (!window.confirm(`Delete the subject "${subject.SubjectName}"?`)) return;
    try {
      await api.del('/subjects/' + subject.SubjectID);
      setError('');
      loadSubjects();
    } catch (err) {
      setError(err.message);
    }
  }

  async function viewSubjectTasks(subject) {
    try {
      setViewTasks(await api.get(`/subjects/${subject.SubjectID}/tasks`));
      setViewing(subject);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Subjects</h1>
          <p className="muted">Your courses for the semester</p>
        </div>
        <button className="btn btn-primary" onClick={openAdd}><Icon name="plus" size={18} /> Add Subject</button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="search-box wide">
        <Icon name="search" size={18} />
        <input placeholder="Search by subject name or code" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>

      {subjects.length === 0 ? (
        <div className="card empty">
          <Icon name="subjects" size={40} />
          <h3>No subjects yet</h3>
          <p className="muted">Add your first subject, then create tasks for it.</p>
        </div>
      ) : (
        <div className="subject-grid">
          {subjects.map((subject, index) => (
            <div key={subject.SubjectID} className={'card subject-card tone-' + (index % 4)}>
              <div className="subject-top">
                <span className="code-chip">{subject.SubjectCode}</span>
                <span className="muted small">Semester {subject.Semester}</span>
              </div>
              <h3>{subject.SubjectName}</h3>
              <p className="muted small">{subject.TeacherName ? 'Teacher: ' + subject.TeacherName : 'No teacher added'}</p>
              {subject.Description && <p className="small">{subject.Description}</p>}
              <p className="small"><strong>{subject.CompletedCount}</strong> of <strong>{subject.TaskCount}</strong> tasks completed</p>
              <div className="card-actions">
                <button className="btn btn-light" onClick={() => viewSubjectTasks(subject)}>View tasks</button>
                <button className="icon-btn" title="Edit" onClick={() => openEdit(subject)}><Icon name="edit" size={18} /></button>
                <button className="icon-btn bad" title="Delete" onClick={() => deleteSubject(subject)}><Icon name="trash" size={18} /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {showForm && (
        <Modal title={editingId ? 'Edit subject' : 'Add subject'} onClose={() => setShowForm(false)}>
          <form onSubmit={handleSubmit} className="form-grid">
            {formError && <div className="alert alert-error full">{formError}</div>}
            <label className="full">Subject name *
              <input name="subjectName" value={form.subjectName} onChange={change} maxLength={100} />
            </label>
            <label>Subject code *
              <input name="subjectCode" value={form.subjectCode} onChange={change} maxLength={20} placeholder="CS-301" />
            </label>
            <label>Semester *
              <select name="semester" value={form.semester} onChange={change}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <label className="full">Teacher name (optional)
              <input name="teacherName" value={form.teacherName} onChange={change} maxLength={100} />
            </label>
            <label className="full">Description (optional)
              <textarea name="description" rows={3} value={form.description} onChange={change} maxLength={500} />
            </label>
            <div className="form-actions full">
              <button type="button" className="btn btn-light" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary">{editingId ? 'Save changes' : 'Add subject'}</button>
            </div>
          </form>
        </Modal>
      )}

      {viewing && (
        <Modal title={'Tasks - ' + viewing.SubjectName} onClose={() => setViewing(null)}>
          {viewTasks.length === 0 ? (
            <p className="muted">This subject has no tasks yet.</p>
          ) : (
            <ul className="plain-list">
              {viewTasks.map((task) => (
                <li key={task.TaskID}>
                  <div>
                    <strong>{task.TaskName}</strong>
                    <div className="muted small">{task.TaskType} - {formatDateTime(task.Deadline)}</div>
                  </div>
                  <StatusBadge task={task} />
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}
    </div>
  );
}
