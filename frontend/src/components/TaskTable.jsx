// TaskTable.jsx - the tasks table used on the Dashboard and the Tasks page.
import Icon from './Icon.jsx';
import { StatusBadge, PriorityBadge, SourceTag } from './StatusBadge.jsx';
import { formatDateTime, isOverdue, timeRemaining, priorityOf } from '../utils.js';

export default function TaskTable({ tasks, onEdit, onDelete, onComplete }) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Task</th>
            <th>Subject</th>
            <th>Type</th>
            <th>Deadline</th>
            <th>Priority</th>
            <th>Status</th>
            <th className="right">Actions</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((task) => (
            <tr key={task.TaskID} className={isOverdue(task) ? 'row-overdue' : ''}>
              <td>
                <strong>{task.TaskName}</strong> <SourceTag task={task} />
                {task.TopicName && <div className="muted small">{task.TopicName}</div>}
                {task.Status !== 'Completed' && (
                  <div className="progress"><span style={{ width: task.ProgressPercent + '%' }} /></div>
                )}
              </td>
              <td>{task.SubjectName}</td>
              <td><span className="type-chip">{task.TaskType}</span></td>
              <td>
                {formatDateTime(task.Deadline)}
                <div className={'small ' + (isOverdue(task) ? 'text-danger' : 'muted')}>{timeRemaining(task)}</div>
              </td>
              <td><PriorityBadge priority={priorityOf(task)} /></td>
              <td><StatusBadge task={task} /></td>
              <td className="right nowrap">
                {task.Status !== 'Completed' && (
                  <button className="icon-btn good" title="Mark as completed" onClick={() => onComplete(task)}>
                    <Icon name="checkCircle" size={18} />
                  </button>
                )}
                <button className="icon-btn" title="Edit" onClick={() => onEdit(task)}><Icon name="edit" size={18} /></button>
                <button className="icon-btn bad" title="Delete" onClick={() => onDelete(task)}><Icon name="trash" size={18} /></button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
