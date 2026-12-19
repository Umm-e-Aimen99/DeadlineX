import { isOverdue } from '../utils.js';

// Colourful, consistent badges. Overdue overrides the normal status colour.
export function StatusBadge({ task }) {
  if (isOverdue(task)) return <span className="badge badge-danger">Overdue</span>;
  if (task.Status === 'Completed') return <span className="badge badge-success">Completed</span>;
  if (task.Status === 'In Progress') return <span className="badge badge-purple">In Progress</span>;
  return <span className="badge badge-gray">Not Started</span>;
}

export function PriorityBadge({ priority }) {
  const className = priority === 'High' ? 'badge-danger' : priority === 'Medium' ? 'badge-warning' : 'badge-success';
  return <span className={'badge ' + className}>{priority}</span>;
}

export function EmailStatusBadge() {
  return null; // email delivery details are not shown to students
}

// Small tag for tasks imported from Google Classroom
export function SourceTag({ task }) {
  return task.Source === 'Classroom' ? <span className="badge badge-classroom">Classroom</span> : null;
}
