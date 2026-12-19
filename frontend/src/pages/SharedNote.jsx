// SharedNote.jsx - PUBLIC read-only view of a shared note (no login needed).
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import Logo from '../components/Logo.jsx';
import MarkdownView from '../components/MarkdownView.jsx';
import { formatDateTime } from '../utils.js';

export default function SharedNote() {
  const { token } = useParams();
  const [note, setNote] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/shared/' + token).then(setNote).catch((err) => setError(err.message));
  }, [token]);

  return (
    <div className="auth-page">
      <div className="auth-card shared">
        <Link to="/"><Logo /></Link>
        {error && <div className="alert alert-error">{error}</div>}
        {note && (
          <>
            <h1>{note.Title}</h1>
            <p className="muted small">Shared by {note.AuthorName} - updated {formatDateTime(note.UpdatedAt)} - read only</p>
            {note.Tags && <div className="tag-row">{note.Tags.split(',').map((t) => <span key={t} className="tag">{t.trim()}</span>)}</div>}
            <MarkdownView text={note.Content} />
          </>
        )}
      </div>
    </div>
  );
}
