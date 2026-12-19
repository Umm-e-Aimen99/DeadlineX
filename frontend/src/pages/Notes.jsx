// Notes.jsx - simple notes workspace: list on the left, editor on the right.
// Formatting uses simple text marks (# heading, **bold**, *italic*, - bullet, 1. numbered).
import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import Icon from '../components/Icon.jsx';
import MarkdownView from '../components/MarkdownView.jsx';
import VoiceButton from '../components/VoiceButton.jsx';
import { formatDateTime } from '../utils.js';

const emptyNote = { noteId: null, title: '', content: '', tags: '', subjectId: '', taskLabel: '', isFavorite: false, isShared: false, shareToken: null };

export default function Notes() {
  const [notes, setNotes] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [taskOptions, setTaskOptions] = useState([]);
  const [search, setSearch] = useState('');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [current, setCurrent] = useState(emptyNote); // the note in the editor
  const [preview, setPreview] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const textRef = useRef(null);
  const titleRef = useRef(null);
  const [interim, setInterim] = useState(''); // live words while speaking

  function loadNotes() {
    const params = new URLSearchParams({ page });
    if (search) params.set('q', search);
    if (onlyFavorites) params.set('favorite', '1');
    api.get('/notes?' + params.toString())
      .then((data) => { setNotes(data.notes); setTotalPages(data.totalPages); })
      .catch((err) => setMessage({ type: 'error', text: err.message }));
  }

  useEffect(() => {
    api.get('/subjects').then(setSubjects).catch(() => {});
    api.get('/tasks/options').then(setTaskOptions).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadNotes, 250);
    return () => clearTimeout(timer);
  }, [search, onlyFavorites, page]);

  // Put a saved note into the editor
  function openNote(note) {
    setCurrent({
      noteId: note.NoteID,
      title: note.Title,
      content: note.Content || '',
      tags: note.Tags || '',
      subjectId: note.SubjectID || '',
      taskLabel: note.TaskLabel || note.TaskName || '',
      isFavorite: Boolean(note.IsFavorite),
      isShared: Boolean(note.IsShared),
      shareToken: note.ShareToken,
      updatedAt: note.UpdatedAt,
    });
    setPreview(false);
    setMessage({ type: '', text: '' });
  }

  function newNote() {
    setCurrent({ ...emptyNote });
    setPreview(false);
    setInterim('');
    setMessage({ type: 'success', text: 'New note ready. Type a title and start writing or speaking.' });
    // jump to the title box so it is clear a new blank note was opened
    setTimeout(() => {
      if (titleRef.current) {
        titleRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
        titleRef.current.focus();
      }
    }, 50);
  }

  function change(event) {
    setCurrent({ ...current, [event.target.name]: event.target.value });
  }

  // ---- Formatting toolbar: edits the text inside the textarea ----
  function wrapSelection(mark) {
    const box = textRef.current;
    const start = box.selectionStart;
    const end = box.selectionEnd;
    const selected = current.content.slice(start, end) || 'text';
    const text = current.content.slice(0, start) + mark + selected + mark + current.content.slice(end);
    setCurrent({ ...current, content: text });
    box.focus();
  }
  function prefixLine(prefix) {
    const box = textRef.current;
    const start = box.selectionStart;
    const lineStart = current.content.lastIndexOf('\n', start - 1) + 1; // beginning of the current line
    const text = current.content.slice(0, lineStart) + prefix + current.content.slice(lineStart);
    setCurrent({ ...current, content: text });
    box.focus();
  }

  async function saveNote() {
    if (!current.title.trim()) return setMessage({ type: 'error', text: 'Please write a title.' });
    const body = {
      title: current.title,
      content: current.content,
      tags: current.tags,
      subjectId: current.subjectId || null,
      taskLabel: current.taskLabel || null,
    };
    try {
      if (current.noteId) {
        await api.put('/notes/' + current.noteId, body);
        setMessage({ type: 'success', text: 'Note saved.' });
      } else {
        const data = await api.post('/notes', body);
        setCurrent({ ...current, noteId: data.noteId });
        setMessage({ type: 'success', text: 'Note created.' });
      }
      loadNotes();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  async function deleteNote() {
    if (!window.confirm('Delete this note?')) return;
    try {
      await api.del('/notes/' + current.noteId);
      newNote();
      loadNotes();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  async function toggleFavorite(noteId) {
    try {
      await api.put(`/notes/${noteId}/favorite`);
      if (current.noteId === noteId) setCurrent({ ...current, isFavorite: !current.isFavorite });
      loadNotes();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  async function enableShare() {
    try {
      const data = await api.post(`/notes/${current.noteId}/share`);
      setCurrent({ ...current, isShared: true, shareToken: data.shareToken });
      loadNotes();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }
  async function disableShare() {
    try {
      await api.del(`/notes/${current.noteId}/share`);
      setCurrent({ ...current, isShared: false });
      loadNotes();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  const shareLink = current.shareToken ? `${window.location.origin}/shared/${current.shareToken}` : '';

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Notes</h1>
          <p className="muted">Write, organise and share your study notes</p>
        </div>
        <button className="btn btn-primary" onClick={newNote}><Icon name="plus" size={18} /> New Note</button>
      </div>

      <div className="notes-layout">
        {/* ----- Left: list of notes ----- */}
        <div className="card notes-list">
          <div className="search-box">
            <Icon name="search" size={18} />
            <input placeholder="Search notes" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          </div>
          <div className="chips">
            <button className={'chip' + (!onlyFavorites ? ' active' : '')} onClick={() => { setOnlyFavorites(false); setPage(1); }}>Recent</button>
            <button className={'chip' + (onlyFavorites ? ' active' : '')} onClick={() => { setOnlyFavorites(true); setPage(1); }}>Favorites</button>
          </div>

          {notes.length === 0 && <p className="muted small">No notes found.</p>}
          {notes.map((note) => (
            <div key={note.NoteID} className={'note-item' + (current.noteId === note.NoteID ? ' active' : '')} onClick={() => openNote(note)}>
              <div className="note-item-top">
                <strong>{note.Title}</strong>
                <button
                  className={'icon-btn star' + (note.IsFavorite ? ' on' : '')}
                  title="Favorite"
                  onClick={(e) => { e.stopPropagation(); toggleFavorite(note.NoteID); }}
                >
                  <Icon name="star" size={16} />
                </button>
              </div>
              <div className="muted small">
                {note.SubjectName || 'No subject'} - {formatDateTime(note.UpdatedAt)}
              </div>
              {note.Tags && <div className="tag-row">{note.Tags.split(',').map((t) => <span key={t} className="tag">{t.trim()}</span>)}</div>}
            </div>
          ))}

          {totalPages > 1 && (
            <div className="pagination">
              <button className="btn btn-light" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
              <span>{page}/{totalPages}</span>
              <button className="btn btn-light" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </div>

        {/* ----- Right: editor ----- */}
        <div className="card note-editor">
          {message.text && <div className={'alert alert-' + message.type}>{message.text}</div>}

          <input ref={titleRef} className="note-title" name="title" placeholder="Note title" value={current.title} onChange={change} maxLength={150} />

          <div className="form-grid">
            <label>Subject
              <select name="subjectId" value={current.subjectId} onChange={change}>
                <option value="">None</option>
                {subjects.map((s) => <option key={s.SubjectID} value={s.SubjectID}>{s.SubjectName}</option>)}
              </select>
            </label>
            <label>Task <span className="muted small">(type a name)</span>
              <input name="taskLabel" list="task-suggestions" value={current.taskLabel} onChange={change}
                maxLength={150} placeholder="e.g. Quiz 3" autoComplete="off" />
              <datalist id="task-suggestions">
                {taskOptions.map((t) => <option key={t.TaskID} value={t.TaskName} />)}
              </datalist>
            </label>
            <label className="full">Tags (separate with commas)
              <input name="tags" value={current.tags} onChange={change} maxLength={200} placeholder="exam, chapter1" />
            </label>
          </div>

          <div className="toolbar">
            <button className="icon-btn" title="Bold" onClick={() => wrapSelection('**')}><Icon name="bold" size={18} /></button>
            <button className="icon-btn" title="Italic" onClick={() => wrapSelection('*')}><Icon name="italic" size={18} /></button>
            <button className="icon-btn" title="Heading" onClick={() => prefixLine('## ')}><Icon name="heading" size={18} /></button>
            <button className="icon-btn" title="Bullet list" onClick={() => prefixLine('- ')}><Icon name="list" size={18} /></button>
            <button className="icon-btn" title="Numbered list" onClick={() => prefixLine('1. ')}><Icon name="listOl" size={18} /></button>
           <VoiceButton
  continuous
  onText={(text) => setCurrent((c) => {
    const base = c.content.replace(/[ \t]+$/, '');
    const glue = !base || base.endsWith('\n') || text.startsWith('\n') ? '' : ' ';
    return { ...c, content: base + glue + text };
  })}
  onInterim={setInterim}
  onError={(text) => setMessage({ type: 'error', text })}
/>
            <span className="spacer" />
            <button className={'chip' + (preview ? ' active' : '')} onClick={() => setPreview(!preview)}>
              <Icon name="eye" size={14} /> Preview
            </button>
          </div>

          {interim && <div className="live-transcript"><Icon name="mic" size={14} /> {interim}</div>}

          {preview ? (
            <div className="note-preview"><MarkdownView text={current.content} /></div>
          ) : (
            <textarea
              ref={textRef}
              name="content"
              className="note-text"
              placeholder="Start writing your note..."
              value={current.content}
              onChange={change}
              maxLength={20000}
            />
          )}

          {current.updatedAt && <p className="muted small">Last updated: {formatDateTime(current.updatedAt)}</p>}

          <div className="form-actions">
            {current.noteId && (
              <>
                <button className="btn btn-light" onClick={() => toggleFavorite(current.noteId)}>
                  <Icon name="star" size={16} /> {current.isFavorite ? 'Unfavorite' : 'Favorite'}
                </button>
                <button className="btn btn-danger-light" onClick={deleteNote}><Icon name="trash" size={16} /> Delete</button>
              </>
            )}
            <button className="btn btn-primary" onClick={saveNote}>Save note</button>
          </div>

          {/* Sharing: only for saved notes */}
          {current.noteId && (
            <div className="share-box">
              <h4><Icon name="share" size={16} /> Sharing</h4>
              {current.isShared ? (
                <>
                  <p className="small muted">Anyone with this link can READ this note (not edit).</p>
                  <div className="share-row">
                    <input readOnly value={shareLink} onFocus={(e) => e.target.select()} />
                    <button className="btn btn-light" onClick={() => navigator.clipboard && navigator.clipboard.writeText(shareLink)}>Copy</button>
                    <button className="btn btn-danger-light" onClick={disableShare}>Disable</button>
                  </div>
                </>
              ) : (
                <>
                  <p className="small muted">This note is private. Create a read-only link to share it.</p>
                  <button className="btn btn-light" onClick={enableShare}><Icon name="link" size={16} /> Create share link</button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
