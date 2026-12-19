// Messages.jsx - inbox for email notification records and announcements.
// "Delete" hides a message from this inbox only (soft delete). It cannot recall an email already delivered.
import { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import { EmailStatusBadge } from '../components/StatusBadge.jsx';
import { formatDateTime } from '../utils.js';

const TABS = [
  { key: 'all', label: 'All Messages' },
  { key: 'unread', label: 'Unread' },
  { key: 'read', label: 'Read' },
  { key: 'announcements', label: 'Announcements' },
];

export default function Messages() {
  const { loadUnread } = useOutletContext();
  const [messages, setMessages] = useState([]);
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState([]); // ids ticked with the checkboxes
  const [openMessage, setOpenMessage] = useState(null);
  const [notice, setNotice] = useState({ type: '', text: '' });

  function loadMessages() {
    api.get(`/messages?filter=${tab}&q=${encodeURIComponent(search)}`)
      .then((list) => {
        setMessages(list);
        setSelected((old) => old.filter((id) => list.some((m) => m.MessageID === id)));
      })
      .catch((err) => setNotice({ type: 'error', text: err.message }));
  }

  useEffect(() => {
    const timer = setTimeout(loadMessages, 250);
    return () => clearTimeout(timer);
  }, [tab, search]);

  // Open a message and mark it as read
  async function open(message) {
    setOpenMessage(message);
    if (!message.IsRead) {
      try {
        await api.put(`/messages/${message.MessageID}/read`);
        loadMessages();
        loadUnread();
      } catch (err) {}
    }
  }

  function toggleSelect(id) {
    setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }
  function toggleAll() {
    setSelected(selected.length === messages.length ? [] : messages.map((m) => m.MessageID));
  }

  async function afterDelete(data) {
    setNotice({ type: 'success', text: data.message });
    setOpenMessage(null);
    setSelected([]);
    loadMessages();
    loadUnread();
  }

  async function deleteOne(message) {
    try { afterDelete(await api.del('/messages/' + message.MessageID)); }
    catch (err) { setNotice({ type: 'error', text: err.message }); }
  }
  async function deleteSelected() {
    if (!window.confirm(`Remove ${selected.length} selected message(s) from your DeadlineX inbox?`)) return;
    try { afterDelete(await api.post('/messages/delete-many', { ids: selected })); }
    catch (err) { setNotice({ type: 'error', text: err.message }); }
  }
  async function deleteAll() {
    if (!window.confirm('Remove ALL messages from your DeadlineX inbox?\n\nEmails already delivered to your email account will stay there.')) return;
    try { afterDelete(await api.del('/messages')); }
    catch (err) { setNotice({ type: 'error', text: err.message }); }
  }
  async function markAllRead() {
    try {
      await api.put('/messages/read-all');
      loadMessages();
      loadUnread();
    } catch (err) { setNotice({ type: 'error', text: err.message }); }
  }

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Messages</h1>
          <p className="muted">Email notification records and DeadlineX announcements</p>
        </div>
        <div className="head-actions">
          <button className="btn btn-light" onClick={markAllRead}>Mark all as read</button>
          <button className="btn btn-danger-light" onClick={deleteAll}>Delete all</button>
        </div>
      </div>

      {notice.text && <div className={'alert alert-' + notice.type}>{notice.text}</div>}

      <div className="card">
        <div className="filters">
          <div className="chips grow">
            {TABS.map((t) => (
              <button key={t.key} className={'chip' + (tab === t.key ? ' active' : '')} onClick={() => setTab(t.key)}>{t.label}</button>
            ))}
          </div>
          <div className="search-box">
            <Icon name="search" size={18} />
            <input placeholder="Search messages" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {messages.length > 0 && (
          <div className="select-bar">
            <label className="check">
              <input type="checkbox" checked={selected.length === messages.length} onChange={toggleAll} />
              <span>Select all</span>
            </label>
            {selected.length > 0 && (
              <button className="btn btn-danger-light" onClick={deleteSelected}>
                <Icon name="trash" size={16} /> Delete selected ({selected.length})
              </button>
            )}
          </div>
        )}

        {messages.length === 0 ? (
          <div className="empty">
            <Icon name="inbox" size={48} />
            <h3>Your inbox is empty</h3>
            <p className="muted">Reminder emails and announcements will appear here.</p>
          </div>
        ) : (
          <div className="message-list">
            {messages.map((m) => (
              <div key={m.MessageID} className={'message-card' + (m.IsRead ? '' : ' unread')}>
                <input type="checkbox" checked={selected.includes(m.MessageID)} onChange={() => toggleSelect(m.MessageID)} aria-label="Select message" />
                <div className="message-body" onClick={() => open(m)}>
                  <div className="message-top">
                    <strong>{m.Subject}</strong>
                    <span className="muted small">{formatDateTime(m.SentAt)}</span>
                  </div>
                  <p className="small muted clamp">{m.MessageBody}</p>
                  <div className="message-tags">
                    <span className="badge badge-purple">{m.MessageType}</span>
                    <span className={'badge ' + (m.IsRead ? 'badge-gray' : 'badge-pink')}>{m.IsRead ? 'Read' : 'Unread'}</span>
                    <EmailStatusBadge status={m.EmailStatus} />
                  </div>
                </div>
                <button className="icon-btn bad" title="Delete" onClick={() => deleteOne(m)}><Icon name="trash" size={18} /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      {openMessage && (
        <div className="modal-backdrop" onMouseDown={() => setOpenMessage(null)}>
          <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{openMessage.Subject}</h3>
              <button className="icon-btn" onClick={() => setOpenMessage(null)} aria-label="Close"><Icon name="x" /></button>
            </div>
            <div className="message-tags">
              <span className="badge badge-purple">{openMessage.MessageType}</span>
              <EmailStatusBadge status={openMessage.EmailStatus} />
              <span className="muted small">{formatDateTime(openMessage.SentAt)}</span>
            </div>
            <p className="message-full">{openMessage.MessageBody}</p>
            <p className="muted small">
              Deleting a message removes it from DeadlineX only. It does not delete an email that was already delivered to your email account.
            </p>
            <div className="form-actions">
              <button className="btn btn-danger-light" onClick={() => deleteOne(openMessage)}>Delete</button>
              <button className="btn btn-primary" onClick={() => setOpenMessage(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
