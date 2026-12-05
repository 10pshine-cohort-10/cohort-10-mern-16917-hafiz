import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { RichTextEditor } from '../components/RichTextEditor';
import { Spinner } from '../components/Spinner';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import noteService from '../services/noteService';
import { NOTE_COLORS } from '../types';
import type { NoteColor } from '../types';
import { countWords } from '../utils/format';
import { TITLE_FORBIDDEN } from '../utils/notes';

const TITLE_ERROR = 'Title cannot contain the characters < or >';

function NoteEditorForm({ noteId }: { noteId: number | null }) {
  const navigate = useNavigate();
  const toast = useToast();

  const [title, setTitle] = useState('');
  const [color, setColor] = useState<NoteColor>('default');
  const [isPinned, setIsPinned] = useState(false);
  const [content, setContent] = useState('');
  const [words, setWords] = useState(0);
  const [initialContent, setInitialContent] = useState<string | null>(noteId === null ? '' : null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirm, setConfirm] = useState<'delete' | 'discard' | null>(null);
  const baseline = useRef<string | null>(null);

  const titleError = TITLE_FORBIDDEN.test(title) ? TITLE_ERROR : undefined;

  useEffect(() => {
    if (noteId === null) return;
    if (!Number.isInteger(noteId)) {
      navigate('/', { replace: true });
      return;
    }
    let cancelled = false;
    noteService
      .get(noteId)
      .then((note) => {
        if (cancelled) return;
        setTitle(note.title);
        setColor(note.color);
        setIsPinned(note.isPinned);
        setContent(note.content);
        setInitialContent(note.content);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        toast.error(getErrorMessage(error, 'Could not open this note'));
        navigate('/', { replace: true });
      });
    return () => {
      cancelled = true;
    };
  }, [noteId, navigate, toast]);

  const handleSave = useCallback(async () => {
    // Never save before an existing note has loaded, or the empty editor would overwrite it.
    if (saving || initialContent === null) return;
    if (titleError) {
      toast.error(titleError);
      return;
    }
    setSaving(true);
    try {
      const payload = { title: title.trim() || 'Untitled', content, color, isPinned };
      if (noteId === null) {
        await noteService.create(payload);
        toast.success('Note created');
      } else {
        await noteService.update(noteId, payload);
        toast.success('Note saved');
      }
      setDirty(false);
      navigate('/');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Could not save the note'));
      setSaving(false);
    }
  }, [saving, initialContent, titleError, title, content, color, isPinned, noteId, navigate, toast]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSave]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const handleCancel = () => (dirty ? setConfirm('discard') : navigate('/'));

  const handleDelete = async () => {
    if (noteId === null) return;
    setSaving(true);
    try {
      await noteService.remove(noteId);
      toast.success('Note deleted');
      navigate('/');
    } catch (error) {
      toast.error(getErrorMessage(error));
      setSaving(false);
      setConfirm(null);
    }
  };

  const handleEditorChange = useCallback((html: string, text: string) => {
    if (baseline.current === null) {
      baseline.current = html; // first call comes from editor creation, not from the user
    } else if (html !== baseline.current) {
      setDirty(true);
    }
    setContent(html);
    setWords(countWords(text));
  }, []);

  if (initialContent === null) return <Spinner label="Opening note…" />;

  return (
    <div className="editor-page" data-color={color}>
      <div className="editor-head">
        <button type="button" className="btn btn-ghost" onClick={handleCancel}>
          <Icon name="arrowLeft" size={18} /> Back
        </button>
        <div className="editor-head-actions">
          {noteId !== null && (
            <button type="button" className="btn btn-ghost danger" onClick={() => setConfirm('delete')} disabled={saving}>
              <Icon name="trash" size={16} /> Delete
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={handleCancel} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" onClick={() => void handleSave()} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>

      <div className="editor-card" data-color={color}>
        <input
          className="title-input"
          value={title}
          maxLength={255}
          placeholder="Untitled note"
          aria-label="Note title"
          aria-invalid={titleError ? true : undefined}
          aria-describedby={titleError ? 'title-error' : undefined}
          onChange={(e) => {
            setTitle(e.target.value);
            setDirty(true);
          }}
        />
        {titleError && (
          <span id="title-error" className="field-error">
            {titleError}
          </span>
        )}

        <div className="editor-meta">
          <div className="color-picker" role="group" aria-label="Note colour">
            {NOTE_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={color === c}
                aria-label={`${c} colour`}
                title={c}
                data-swatch={c}
                className={`swatch${color === c ? ' is-active' : ''}`}
                onClick={() => {
                  setColor(c);
                  setDirty(true);
                }}
              />
            ))}
          </div>
          <button
            type="button"
            className={`btn btn-chip${isPinned ? ' is-active' : ''}`}
            aria-pressed={isPinned}
            onClick={() => {
              setIsPinned((p) => !p);
              setDirty(true);
            }}
          >
            <Icon name="pin" size={14} /> {isPinned ? 'Pinned' : 'Pin note'}
          </button>
          <span className="muted small word-count">
            {words} {words === 1 ? 'word' : 'words'}. Press Ctrl+S to save.
          </span>
        </div>

        <RichTextEditor initialContent={initialContent} onChange={handleEditorChange} />
      </div>

      {confirm === 'delete' && (
        <ConfirmDialog
          title="Delete this note?"
          message="This note will be permanently deleted. This cannot be undone."
          busy={saving}
          onConfirm={() => void handleDelete()}
          onCancel={() => setConfirm(null)}
        />
      )}
      {confirm === 'discard' && (
        <ConfirmDialog
          title="Discard changes?"
          message="You have unsaved changes. If you leave now they will be lost."
          confirmLabel="Discard"
          onConfirm={() => navigate('/')}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}

/** Remounts the form for every note so no editor, dirty or content state leaks between notes. */
export default function NoteEditor() {
  const { id } = useParams();
  return <NoteEditorForm key={id ?? 'new'} noteId={id ? Number(id) : null} />;
}
