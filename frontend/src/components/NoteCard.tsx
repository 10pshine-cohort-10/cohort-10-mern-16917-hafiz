import type { Note } from '../types';
import { stripHtml, timeAgo } from '../utils/format';
import { Icon } from './Icon';

interface NoteCardProps {
  note: Note;
  onOpen: (note: Note) => void;
  onTogglePin: (note: Note) => void;
  onDelete: (note: Note) => void;
}

export function NoteCard({ note, onOpen, onTogglePin, onDelete }: NoteCardProps) {
  const preview = stripHtml(note.content);

  return (
    <article className="note-card" data-color={note.color}>
      <button type="button" className="note-body" onClick={() => onOpen(note)} aria-label={`Open note ${note.title}`}>
        <h3 className="note-title">{note.title}</h3>
        <p className="note-preview">{preview || 'Empty note'}</p>
      </button>
      <footer className="note-footer">
        <span className="note-date">{timeAgo(note.updatedAt)}</span>
        <div className="note-actions">
          <button
            type="button"
            className={`icon-btn icon-btn-sm${note.isPinned ? ' is-active' : ''}`}
            onClick={() => onTogglePin(note)}
            aria-label={note.isPinned ? 'Unpin note' : 'Pin note'}
            aria-pressed={note.isPinned}
          >
            <Icon name="pin" size={16} />
          </button>
          <button type="button" className="icon-btn icon-btn-sm danger" onClick={() => onDelete(note)} aria-label="Delete note">
            <Icon name="trash" size={16} />
          </button>
        </div>
      </footer>
    </article>
  );
}
