// TaskFormModal.jsx - the Add / Edit task form (used by the Dashboard and Tasks pages).
import { useState } from 'react';
import { api } from '../api.js';
import Modal from './Modal.jsx';
import VoiceButton from './VoiceButton.jsx';
import { TASK_TYPES, DIFFICULTIES, STATUSES, toDateInput, toTimeInput } from '../utils.js';

export default function TaskFormModal({ task, subjects, onClose, onSaved }) {
  const editing = Boolean(task); // task given = edit mode, otherwise add mode

  // Starting values of the form
  const [form, setForm] = useState(
    editing
      ? {
          subjectName: task.SubjectName,
          taskType: task.TaskType,
          taskName: task.TaskName,
          topicName: task.TopicName || '',
          description: task.Description || '',
          difficultyLevel: task.DifficultyLevel,
          deadlineDate: toDateInput(task.Deadline),
          deadlineTime: toTimeInput(task.Deadline),
          estimatedHours: task.EstimatedHours,
          actualHours: task.ActualHours,
          status: task.Status,
          progressPercent: task.ProgressPercent,
          taskNotes: task.TaskNotes || '',
        }
      : {
          subjectName: '',
          taskType: 'Assignment',
          taskName: '',
          topicName: '',
          description: '',
          difficultyLevel: 'Medium',
          deadlineDate: '',
          deadlineTime: '23:59',
          estimatedHours: 1,
          actualHours: 0,
          status: 'Not Started',
          progressPercent: 0,
          taskNotes: '',
        }
  );
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  function change(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    // Frontend validation (the backend validates again)
    if (!form.subjectName.trim()) return setError('Please type the subject name.');
    if (!form.taskName.trim()) return setError('Task name is required.');
    if (!form.deadlineDate) return setError('Please choose a deadline date.');
    if (Number(form.progressPercent) < 0 || Number(form.progressPercent) > 100) return setError('Progress must be 0 to 100.');

    const body = {
      ...form,
      deadline: `${form.deadlineDate}T${form.deadlineTime || '23:59'}`,
    };

    setSaving(true);
    try {
      if (editing) await api.put('/tasks/' + task.TaskID, body);
      else await api.post('/tasks', body);
      onSaved();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  return (
    <Modal title={editing ? 'Edit task' : 'Add new task'} onClose={onClose} wide>
      <form onSubmit={handleSubmit} className="form-grid">
        {error && <div className="alert alert-error full">{error}</div>}

        <label>Subject * <span className="muted small">(type a name)</span>
          <input name="subjectName" list="subject-suggestions" value={form.subjectName} onChange={change}
            maxLength={100} placeholder="e.g. Database Systems" autoComplete="off" />
          <datalist id="subject-suggestions">
            {subjects.map((s) => <option key={s.SubjectID} value={s.SubjectName} />)}
          </datalist>
        </label>
        <label>Task type *
          <select name="taskType" value={form.taskType} onChange={change}>
            {TASK_TYPES.map((t) => <option key={t}>{t}</option>)}
          </select>
        </label>
        <label className="full">Task name * <span className="muted small">(or press the mic and speak)</span>
          <div className="voice-field">
            <input name="taskName" value={form.taskName} onChange={change} required maxLength={150} placeholder="e.g. ER Diagram Assignment" />
            <VoiceButton onText={(text) => setForm((f) => ({ ...f, taskName: (f.taskName ? f.taskName + ' ' : '') + text }))} />
          </div>
        </label>
        <label className="full">Topic name
          <input name="topicName" value={form.topicName} onChange={change} maxLength={150} placeholder="e.g. Normalization" />
        </label>
        <label className="full">Description
          <textarea name="description" rows={2} value={form.description} onChange={change} maxLength={1000} />
        </label>
        <label>Difficulty
          <select name="difficultyLevel" value={form.difficultyLevel} onChange={change}>
            {DIFFICULTIES.map((d) => <option key={d}>{d}</option>)}
          </select>
        </label>
        <label>Status
          <select name="status" value={form.status} onChange={change}>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
        <label>Deadline date *
          <input type="date" required name="deadlineDate" value={form.deadlineDate} onChange={change} />
        </label>
        <label>Deadline time
          <input type="time" name="deadlineTime" value={form.deadlineTime} onChange={change} />
        </label>
        <label>Estimated hours
          <input type="number" min="0" max="999" step="0.5" name="estimatedHours" value={form.estimatedHours} onChange={change} />
        </label>
        <label>Actual hours spent
          <input type="number" min="0" max="999" step="0.5" name="actualHours" value={form.actualHours} onChange={change} />
        </label>
        <label className="full">Progress: {form.status === 'Completed' ? 100 : form.progressPercent}%
          <input type="range" min="0" max="100" step="5" name="progressPercent"
            value={form.status === 'Completed' ? 100 : form.progressPercent} onChange={change} />
        </label>
        <label className="full">Notes (optional)
          <div className="voice-field">
            <textarea name="taskNotes" rows={2} value={form.taskNotes} onChange={change} maxLength={1000} />
            <VoiceButton onText={(text) => setForm((f) => ({ ...f, taskNotes: (f.taskNotes ? f.taskNotes + ' ' : '') + text }))} />
          </div>
        </label>

        <div className="form-actions full">
          <button type="button" className="btn btn-light" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Saving...' : editing ? 'Save changes' : 'Add task'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
