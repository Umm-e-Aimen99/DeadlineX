// utils.js - small helper functions used by many pages.

export function formatDate(value) {
  if (!value) return '-';
  return new Date(value).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function formatDateTime(value) {
  if (!value) return '-';
  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

// Is the task overdue? (deadline passed and not completed)
export function isOverdue(task) {
  return task.Status !== 'Completed' && new Date(task.Deadline) < new Date();
}

// "2 days 3 hours left"  /  "Overdue by 5 hours"  /  "Completed"
export function timeRemaining(task) {
  if (task.Status === 'Completed') return 'Completed';
  const minutes = Math.round((new Date(task.Deadline) - new Date()) / 60000);
  const absolute = Math.abs(minutes);
  const days = Math.floor(absolute / 1440);
  const hours = Math.floor((absolute % 1440) / 60);
  const mins = absolute % 60;

  let text;
  if (days > 0) text = `${days}d ${hours}h`;
  else if (hours > 0) text = `${hours}h ${mins}m`;
  else text = `${mins}m`;

  return minutes < 0 ? `Overdue by ${text}` : `${text} left`;
}

// The Priority column is based on the difficulty level
export function priorityOf(task) {
  if (task.DifficultyLevel === 'Hard') return 'High';
  if (task.DifficultyLevel === 'Medium') return 'Medium';
  return 'Low';
}

// For <input type="date"> and <input type="time">
export function toDateInput(value) {
  const d = new Date(value);
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${month}-${day}`;
}
export function toTimeInput(value) {
  const d = new Date(value);
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

export function getInitials(name) {
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

export const TASK_TYPES = ['Assignment', 'Quiz', 'Exam', 'Project', 'Presentation', 'Lab', 'Other'];
export const DIFFICULTIES = ['Easy', 'Medium', 'Hard'];
export const STATUSES = ['Not Started', 'In Progress', 'Completed'];
