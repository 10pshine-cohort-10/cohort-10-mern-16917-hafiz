import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { NoteCard } from '../components/NoteCard';
import { Spinner } from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { getErrorMessage } from '../services/api';
import { connectRealtime } from '../services/realtime';
import { readToken } from '../services/tokenStorage';
import noteService from '../services/noteService';
import type { Note } from '../types';
import { greeting } from '../utils/format';
import { ImportLimitError, MAX_IMPORT_BYTES, MAX_IMPORT_NOTES, SORT_OPTIONS, isToday, parseImportFile, sortNotes } from '../utils/notes';
import type { SortKey } from '../utils/notes';

type Filter = 'all' | 'pinned';

interface Stats {
  total: number;
  pinned: number;
  today: number;
}

const computeStats = (notes: Note[]): Stats => ({
  total: notes.length,
  pinned: notes.filter((n) => n.isPinned).length,
  today: notes.filter((n) => isToday(n.updatedAt)).length,
});

export default function Dashboard() {
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const latestRequest = useRef(0);
  const latestStats = useRef(0);

  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [sort, setSort] = useState<SortKey>('updated');
  const [stats, setStats] = useState<Stats>({ total: 0, pinned: 0, today: 0 });
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [live, setLive] = useState(false);
  const debouncedSearch = useDebounce(search);
  const query = debouncedSearch.trim();
  const unfiltered = query === '' && filter === 'all';

  // Account-wide statistics never come from filtered results, so they are fetched on their own.
  const refreshStats = useCallback((): Promise<void> => {
    latestStats.current += 1;
    const requestId = latestStats.current;
    return noteService
      .list()
      .then((all) => {
        if (requestId === latestStats.current) setStats(computeStats(all));
      })
      .catch(() => undefined); // the statistics are secondary, the list already reports errors
  }, []);

  const load = useCallback((): Promise<void> => {
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    const isCurrent = (): boolean => requestId === latestRequest.current;

    return noteService
      .list({ search: query, pinned: filter === 'pinned' })
      .then((data) => {
        if (!isCurrent()) return; // a newer search is already running, ignore this answer
        setNotes(data);
        if (unfiltered) {
          latestStats.current += 1; // the list is the whole account, so drop any older statistics request
          setStats(computeStats(data));
        } else {
          void refreshStats();
        }
      })
      .catch((error: unknown) => {
        if (isCurrent()) toast.error(getErrorMessage(error, 'Could not load your notes'));
      })
      .finally(() => {
        if (isCurrent()) setLoading(false);
      });
  }, [query, filter, unfiltered, toast, refreshStats]);

  useEffect(() => {
    void load();
  }, [load]);

  // Always call the latest load() from the long-lived socket listener.
  const loadRef = useRef(load);
  useEffect(() => {
    loadRef.current = load;
  }, [load]);

  // Live updates: reload when this account's notes change in another tab or on another device.
  useEffect(() => {
    const token = readToken();
    if (!token) return;
    return connectRealtime(token, {
      onChange: () => void loadRef.current(),
      onStatus: (connected) => {
        setLive(connected);
        // Socket.IO does not replay events missed while offline, so catch up after every (re)connect.
        if (connected) void loadRef.current();
      },
    });
  }, []);

  const handleTogglePin = async (note: Note) => {
    try {
      await noteService.update(note.id, { isPinned: !note.isPinned });
      toast.success(note.isPinned ? 'Note unpinned' : 'Note pinned');
      await loadRef.current();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDelete = async () => {
    if (!noteToDelete) return;
    setDeleting(true);
    try {
      await noteService.remove(noteToDelete.id);
      toast.success('Note deleted');
      setNoteToDelete(null);
      await loadRef.current();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeleting(false);
    }
  };

  const handleExport = async () => {
    try {
      const data = await noteService.exportAll();
      const blob = new Blob([JSON.stringify({ notes: data }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `notely-export-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${data.length} ${data.length === 1 ? 'note' : 'notes'}`);
    } catch (error) {
      toast.error(getErrorMessage(error, 'Export failed'));
    }
  };

  const handleImport = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > MAX_IMPORT_BYTES) {
      toast.error('That file is too large. The limit is 2 MB.');
      return;
    }
    try {
      const { notes: items, skipped } = parseImportFile(await file.text());
      const count = await noteService.importMany(items);
      const left = skipped > 0 ? ` (${skipped} ${skipped === 1 ? 'entry was' : 'entries were'} not notes and skipped)` : '';
      toast.success(`Imported ${count} ${count === 1 ? 'note' : 'notes'}${left}`);
      await loadRef.current();
    } catch (error) {
      if (error instanceof ImportLimitError) {
        toast.error(`That file has ${error.count} notes. You can import up to ${MAX_IMPORT_NOTES} at a time.`);
      } else if (error instanceof SyntaxError) {
        toast.error('That file is not a valid notes export');
      } else {
        toast.error(getErrorMessage(error, 'Import failed'));
      }
    }
  };

  const openNote = (note: Note) => navigate(`/notes/${note.id}`);
  const ordered = sortNotes(notes, sort);
  const pinned = ordered.filter((n) => n.isPinned);
  const others = ordered.filter((n) => !n.isPinned);
  const showSections = unfiltered && pinned.length > 0;

  const renderGrid = (list: Note[]) => (
    <div className="notes-grid">
      {list.map((note) => (
        <NoteCard key={note.id} note={note} onOpen={openNote} onTogglePin={handleTogglePin} onDelete={setNoteToDelete} />
      ))}
    </div>
  );

  return (
    <div className="dashboard">
      <section className="page-head">
        <div>
          <h1>
            {greeting()}, {user?.name.split(' ')[0]}
          </h1>
          <p className="muted">Here is what is on your mind today.</p>
          <p className={`live${live ? ' is-on' : ''}`} role="status">
            <span className="live-dot" aria-hidden="true" />
            {live ? 'Live updates on' : 'Live updates off'}
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => navigate('/notes/new')}>
          <Icon name="plus" size={18} /> New note
        </button>
      </section>

      <section className="stats" aria-label="Note statistics">
        <div className="stat">
          <span className="stat-value">{stats.total}</span>
          <span className="stat-label">Total notes</span>
        </div>
        <div className="stat">
          <span className="stat-value">{stats.pinned}</span>
          <span className="stat-label">Pinned</span>
        </div>
        <div className="stat">
          <span className="stat-value">{stats.today}</span>
          <span className="stat-label">Edited today</span>
        </div>
      </section>

      <section className="toolbar" aria-label="Search and filters">
        <div className="search">
          <Icon name="search" size={18} />
          <input type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search notes…" aria-label="Search notes" />
        </div>
        <div className="segmented" role="group" aria-label="Filter notes">
          {(['all', 'pinned'] as const).map((f) => (
            <button key={f} type="button" aria-pressed={filter === f} className={filter === f ? 'is-active' : ''} onClick={() => setFilter(f)}>
              {f === 'all' ? 'All' : 'Pinned'}
            </button>
          ))}
        </div>
        <select className="select" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort notes">
          {SORT_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <div className="toolbar-actions">
          <button type="button" className="btn btn-ghost" onClick={() => void handleExport()}>
            <Icon name="download" size={16} /> Export
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => fileInput.current?.click()}>
            <Icon name="upload" size={16} /> Import
          </button>
          <input ref={fileInput} type="file" accept="application/json,.json" hidden aria-label="Import notes file" data-testid="import-input" onChange={(e) => void handleImport(e)} />
        </div>
      </section>

      {loading ? (
        <Spinner label="Loading notes…" />
      ) : notes.length === 0 ? (
        <div className="empty">
          <div className="empty-icon">
            <Icon name="note" size={32} />
          </div>
          <h3>{unfiltered ? 'No notes yet' : 'No matching notes'}</h3>
          <p className="muted">{unfiltered ? 'Create your first note to get started.' : 'Try a different search or filter.'}</p>
          {unfiltered && (
            <button type="button" className="btn btn-primary" onClick={() => navigate('/notes/new')}>
              <Icon name="plus" size={18} /> Create a note
            </button>
          )}
        </div>
      ) : showSections ? (
        <>
          <h2 className="section-title">Pinned</h2>
          {renderGrid(pinned)}
          {others.length > 0 && (
            <>
              <h2 className="section-title">Other notes</h2>
              {renderGrid(others)}
            </>
          )}
        </>
      ) : (
        renderGrid(ordered)
      )}

      {noteToDelete && (
        <ConfirmDialog
          title="Delete this note?"
          message={`"${noteToDelete.title}" will be permanently deleted. This cannot be undone.`}
          busy={deleting}
          onConfirm={() => void handleDelete()}
          onCancel={() => setNoteToDelete(null)}
        />
      )}
    </div>
  );
}
