import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../src/context/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import { ToastProvider } from '../src/context/ToastContext';
import Dashboard from '../src/pages/Dashboard';
import noteService from '../src/services/noteService';
import { connectRealtime } from '../src/services/realtime';
import type { RealtimeHandlers } from '../src/services/realtime';
import { TOKEN_KEY } from '../src/services/tokenStorage';
import type { Note, User } from '../src/types';

jest.mock('../src/services/noteService');
jest.mock('../src/services/realtime', () => ({ connectRealtime: jest.fn(() => jest.fn()) }));

const mocked = noteService as jest.Mocked<typeof noteService>;
const mockedConnect = connectRealtime as jest.MockedFunction<typeof connectRealtime>;
const user: User = { id: 1, name: 'Hafiz Faizan', email: 'h@example.com', createdAt: new Date().toISOString() };

const makeNote = (overrides: Partial<Note> = {}): Note => ({
  id: 1,
  title: 'Groceries',
  content: '<p>Milk and eggs</p>',
  color: 'default',
  isPinned: false,
  createdAt: '2026-01-01T10:00:00Z',
  updatedAt: new Date().toISOString(),
  ...overrides,
});

const renderDashboard = () =>
  render(
    <ThemeProvider>
      <ToastProvider>
        <AuthContext.Provider
          value={{ user, loading: false, unavailable: false, login: jest.fn(), signup: jest.fn(), logout: jest.fn(), retry: jest.fn() }}
        >
          <MemoryRouter initialEntries={['/']}>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/notes/new" element={<p>New note page</p>} />
              <Route path="/notes/:id" element={<p>Edit note page</p>} />
            </Routes>
          </MemoryRouter>
        </AuthContext.Provider>
      </ToastProvider>
    </ThemeProvider>,
  );

describe('Dashboard', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    mockedConnect.mockReturnValue(jest.fn());
    mocked.list.mockResolvedValue([makeNote()]);
  });

  test('greets the user and lists their notes', () => {
    renderDashboard();
    return screen.findByText('Groceries').then(() => {
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/hafiz/i);
      expect(screen.getByText('Milk and eggs')).toBeInTheDocument();
      expect(within(screen.getByLabelText('Note statistics')).getByText('Total notes')).toBeInTheDocument();
    });
  });

  test('shows an empty state with a call to action', () => {
    mocked.list.mockResolvedValue([]);
    renderDashboard();
    return screen
      .findByText('No notes yet')
      .then(() => userEvent.click(screen.getByRole('button', { name: /create a note/i })))
      .then(() => expect(screen.getByText('New note page')).toBeInTheDocument());
  });

  test('shows a toast when the notes cannot be loaded', () => {
    mocked.list.mockRejectedValue(new Error('boom'));
    renderDashboard();
    return screen.findByText(/could not load your notes/i).then((el) => expect(el).toBeInTheDocument());
  });

  test('splits pinned notes from the rest', () => {
    mocked.list.mockResolvedValue([makeNote({ id: 1, title: 'Pinned one', isPinned: true }), makeNote({ id: 2, title: 'Plain one' })]);
    renderDashboard();
    return screen.findByText('Pinned one').then(() => {
      expect(screen.getByRole('heading', { name: 'Pinned' })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Other notes' })).toBeInTheDocument();
    });
  });

  test('searches on the server after the user stops typing', () => {
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.type(screen.getByLabelText('Search notes'), 'milk'))
      .then(() => waitFor(() => expect(mocked.list).toHaveBeenCalledWith({ search: 'milk', pinned: false })));
  });

  test('filters pinned notes', () => {
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: 'Pinned' })))
      .then(() => waitFor(() => expect(mocked.list).toHaveBeenCalledWith({ search: '', pinned: true })))
      .then(() => expect(screen.getByRole('button', { name: 'Pinned' })).toHaveAttribute('aria-pressed', 'true'));
  });

  test('sorts notes by title', () => {
    mocked.list.mockResolvedValue([makeNote({ id: 1, title: 'Zebra' }), makeNote({ id: 2, title: 'Apple' })]);
    renderDashboard();
    return screen
      .findByText('Zebra')
      .then(() => userEvent.selectOptions(screen.getByLabelText('Sort notes'), 'title'))
      .then(() => {
        const titles = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
        expect(titles).toEqual(['Apple', 'Zebra']);
      });
  });

  test('opens a note in the editor', () => {
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: /open note groceries/i })))
      .then(() => expect(screen.getByText('Edit note page')).toBeInTheDocument());
  });

  test('pins a note and reloads the list', () => {
    mocked.update.mockResolvedValue(makeNote({ isPinned: true }));
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: /pin note/i })))
      .then(() => waitFor(() => expect(mocked.update).toHaveBeenCalledWith(1, { isPinned: true })))
      .then(() => waitFor(() => expect(mocked.list).toHaveBeenCalledTimes(2)));
  });

  test('asks for confirmation before deleting', () => {
    mocked.remove.mockResolvedValue(undefined);
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: /delete note/i })))
      .then(() => {
        expect(screen.getByRole('dialog')).toBeInTheDocument();
        expect(mocked.remove).not.toHaveBeenCalled();
        return userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
      })
      .then(() => waitFor(() => expect(mocked.remove).toHaveBeenCalledWith(1)));
  });

  test('cancelling the dialog keeps the note', () => {
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: /delete note/i })))
      .then(() => userEvent.click(screen.getByRole('button', { name: /cancel/i })))
      .then(() => {
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
        expect(mocked.remove).not.toHaveBeenCalled();
      });
  });

  test('exports notes as a JSON download', () => {
    mocked.exportAll.mockResolvedValue([{ title: 'A', content: '', color: 'default', isPinned: false }]);
    const createUrl = jest.fn(() => 'blob:notes');
    const revokeUrl = jest.fn();
    Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: revokeUrl });
    const click = jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);

    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: /export/i })))
      .then(() => screen.findByText(/exported 1 note/i))
      .then(() => {
        expect(createUrl).toHaveBeenCalledTimes(1);
        expect(click).toHaveBeenCalledTimes(1);
        expect(revokeUrl).toHaveBeenCalledWith('blob:notes');
        click.mockRestore();
      });
  });

  test('imports a valid file and cleans titles', () => {
    mocked.importMany.mockResolvedValue(1);
    renderDashboard();
    const file = new File([JSON.stringify({ notes: [{ title: '<b>Hi</b>', content: '<p>x</p>' }] })], 'notes.json', {
      type: 'application/json',
    });
    return screen
      .findByText('Groceries')
      .then(() => userEvent.upload(screen.getByTestId('import-input'), file))
      .then(() => waitFor(() => expect(mocked.importMany).toHaveBeenCalledTimes(1)))
      .then(() => {
        expect(mocked.importMany.mock.calls[0][0][0].title).toBe('bHi/b');
        return screen.findByText(/imported 1 note/i);
      })
      .then((toast) => expect(toast).toBeInTheDocument());
  });

  test('rejects a file that is not a notes export', () => {
    renderDashboard();
    const file = new File(['not json'], 'bad.json', { type: 'application/json' });
    return screen
      .findByText('Groceries')
      .then(() => userEvent.upload(screen.getByTestId('import-input'), file))
      .then(() => screen.findByText(/not a valid notes export/i))
      .then((toast) => {
        expect(toast).toBeInTheDocument();
        expect(mocked.importMany).not.toHaveBeenCalled();
      });
  });

  test('does not open a live connection without a saved session', () => {
    renderDashboard();
    return screen.findByText('Groceries').then(() => expect(mockedConnect).not.toHaveBeenCalled());
  });

  test('reloads the notes when another session changes them', () => {
    localStorage.setItem(TOKEN_KEY, 'tok');
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => {
        expect(mockedConnect).toHaveBeenCalledWith('tok', expect.any(Object));
        const handlers = mockedConnect.mock.calls[0][1] as RealtimeHandlers;
        mocked.list.mockResolvedValue([makeNote(), makeNote({ id: 2, title: 'From another tab' })]);
        act(() => handlers.onChange());
        return screen.findByText('From another tab');
      })
      .then((el) => expect(el).toBeInTheDocument());
  });

  test('shows whether live updates are connected', () => {
    localStorage.setItem(TOKEN_KEY, 'tok');
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => {
        expect(screen.getByText('Live updates off')).toBeInTheDocument();
        const handlers = mockedConnect.mock.calls[0][1] as RealtimeHandlers;
        act(() => handlers.onStatus?.(true));
        return screen.findByText('Live updates on');
      })
      .then((el) => expect(el).toBeInTheDocument());
  });

  test('closes the live connection when leaving the dashboard', () => {
    const disconnect = jest.fn();
    mockedConnect.mockReturnValue(disconnect);
    localStorage.setItem(TOKEN_KEY, 'tok');
    const view = renderDashboard();
    return screen.findByText('Groceries').then(() => {
      view.unmount();
      expect(disconnect).toHaveBeenCalledTimes(1);
    });
  });

  test('keeps account statistics correct while a filter is active', () => {
    let stillPinned = true;
    mocked.list.mockImplementation((params) => {
      const all = [makeNote({ id: 1, isPinned: stillPinned })];
      return Promise.resolve(params?.pinned ? all.filter((n) => n.isPinned) : all);
    });
    mocked.update.mockImplementation(() => {
      stillPinned = false;
      return Promise.resolve(makeNote({ isPinned: false }));
    });
    renderDashboard();
    const pinnedStat = () => within(screen.getByLabelText('Note statistics')).getByText('Pinned').parentElement;

    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: 'Pinned' })))
      .then(() => waitFor(() => expect(pinnedStat()).toHaveTextContent('1')))
      .then(() => userEvent.click(screen.getByRole('button', { name: /unpin note/i })))
      .then(() => screen.findByText('No matching notes'))
      .then(() => waitFor(() => expect(pinnedStat()).toHaveTextContent('0')));
  });

  test('a slow mutation reloads with the filter that is active when it finishes', () => {
    let finishUpdate: (note: Note) => void = () => undefined;
    mocked.update.mockReturnValue(
      new Promise<Note>((resolve) => {
        finishUpdate = resolve;
      }),
    );
    renderDashboard();
    const lastFilteredCall = () => mocked.list.mock.calls.filter(([params]) => params !== undefined).at(-1)?.[0];

    return screen
      .findByText('Groceries')
      .then(() => userEvent.click(screen.getByRole('button', { name: /pin note/i })))
      .then(() => userEvent.click(screen.getByRole('button', { name: 'Pinned' })))
      .then(() => waitFor(() => expect(lastFilteredCall()).toEqual({ search: '', pinned: true })))
      .then(() => {
        finishUpdate(makeNote({ isPinned: true }));
        return waitFor(() => expect(mocked.update).toHaveBeenCalledTimes(1));
      })
      .then(() => screen.findByText(/note pinned/i))
      .then(() => expect(lastFilteredCall()).toEqual({ search: '', pinned: true }));
  });

  test('reloads the notes after the live connection comes back', () => {
    localStorage.setItem(TOKEN_KEY, 'tok');
    renderDashboard();
    return screen
      .findByText('Groceries')
      .then(() => {
        const handlers = mockedConnect.mock.calls[0][1] as RealtimeHandlers;
        const before = mocked.list.mock.calls.length;
        act(() => handlers.onStatus?.(false));
        expect(mocked.list.mock.calls.length).toBe(before);
        act(() => handlers.onStatus?.(true));
        return waitFor(() => expect(mocked.list.mock.calls.length).toBeGreaterThan(before));
      });
  });

  test('refuses a file with more than 500 notes and says why', () => {
    renderDashboard();
    const notes = Array.from({ length: 501 }, (_, i) => ({ title: `n${i}` }));
    const file = new File([JSON.stringify({ notes })], 'big.json', { type: 'application/json' });
    return screen
      .findByText('Groceries')
      .then(() => userEvent.upload(screen.getByTestId('import-input'), file))
      .then(() => screen.findByText(/has 501 notes.*up to 500/i))
      .then((toast) => {
        expect(toast).toBeInTheDocument();
        expect(mocked.importMany).not.toHaveBeenCalled();
      });
  });

  test('tells the user when entries of an import file were skipped', () => {
    mocked.importMany.mockResolvedValue(1);
    renderDashboard();
    const file = new File([JSON.stringify([{ title: 'Real' }, { other: 1 }])], 'mixed.json', { type: 'application/json' });
    return screen
      .findByText('Groceries')
      .then(() => userEvent.upload(screen.getByTestId('import-input'), file))
      .then(() => screen.findByText(/imported 1 note.*1 entry was not notes/i))
      .then((toast) => expect(toast).toBeInTheDocument());
  });
});
