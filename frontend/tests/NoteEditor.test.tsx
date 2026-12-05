import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { ToastProvider } from '../src/context/ToastContext';
import NoteEditor from '../src/pages/NoteEditor';
import noteService from '../src/services/noteService';
import type { Note } from '../src/types';

jest.mock('../src/services/noteService');

// TipTap needs a real browser layout engine, so the rich-text component is replaced by a plain textarea.
jest.mock('../src/components/RichTextEditor', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    RichTextEditor: ({ initialContent, onChange }: { initialContent: string; onChange: (html: string, text: string) => void }) => {
      React.useEffect(() => {
        onChange(initialContent, '');
      }, []); // eslint-disable-line react-hooks/exhaustive-deps
      return React.createElement('textarea', {
        'aria-label': 'Note content',
        defaultValue: initialContent,
        onChange: (e: { target: { value: string } }) => onChange(`<p>${e.target.value}</p>`, e.target.value),
      });
    },
  };
});

const mocked = noteService as jest.Mocked<typeof noteService>;

const existing: Note = {
  id: 5,
  title: 'Existing',
  content: '<p>Old</p>',
  color: 'green',
  isPinned: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-02T00:00:00Z',
};

const renderEditor = (path: string) =>
  render(
    <ToastProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/" element={<p>Dashboard page</p>} />
          <Route path="/notes/new" element={<NoteEditor />} />
          <Route path="/notes/:id" element={<NoteEditor />} />
        </Routes>
      </MemoryRouter>
    </ToastProvider>,
  );

const save = () => userEvent.click(screen.getByRole('button', { name: /^save$/i }));

describe('NoteEditor', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mocked.create.mockResolvedValue(existing);
    mocked.update.mockResolvedValue(existing);
    mocked.remove.mockResolvedValue(undefined);
    mocked.get.mockResolvedValue(existing);
  });

  test('creates a note and returns to the dashboard', () => {
    renderEditor('/notes/new');
    return userEvent
      .type(screen.getByLabelText('Note title'), 'Shopping')
      .then(() => userEvent.type(screen.getByLabelText('Note content'), 'Milk'))
      .then(save)
      .then(() => screen.findByText('Dashboard page'))
      .then(() => {
        expect(mocked.create).toHaveBeenCalledWith({ title: 'Shopping', content: '<p>Milk</p>', color: 'default', isPinned: false });
      });
  });

  test('saves an empty title as Untitled', () => {
    renderEditor('/notes/new');
    return save()
      .then(() => screen.findByText('Dashboard page'))
      .then(() => expect(mocked.create.mock.calls[0][0].title).toBe('Untitled'));
  });

  test('refuses titles with angle brackets and explains why', () => {
    renderEditor('/notes/new');
    return userEvent
      .type(screen.getByLabelText('Note title'), 'a<b')
      .then(() => {
        expect(screen.getByLabelText('Note title')).toHaveAttribute('aria-invalid', 'true');
        expect(screen.getByLabelText('Note title')).toHaveAccessibleDescription(/cannot contain/i);
        return save();
      })
      .then(() => expect(mocked.create).not.toHaveBeenCalled());
  });

  test('saves the chosen colour and pin state', () => {
    renderEditor('/notes/new');
    return userEvent
      .click(screen.getByRole('button', { name: /blue colour/i }))
      .then(() => userEvent.click(screen.getByRole('button', { name: /pin note/i })))
      .then(save)
      .then(() => waitFor(() => expect(mocked.create).toHaveBeenCalledTimes(1)))
      .then(() => {
        expect(mocked.create.mock.calls[0][0]).toMatchObject({ color: 'blue', isPinned: true });
      });
  });

  test('loads an existing note and updates it', () => {
    renderEditor('/notes/5');
    return screen
      .findByDisplayValue('Existing')
      .then(() => userEvent.type(screen.getByLabelText('Note title'), ' note'))
      .then(save)
      .then(() => waitFor(() => expect(mocked.update).toHaveBeenCalledTimes(1)))
      .then(() => {
        expect(mocked.get).toHaveBeenCalledWith(5);
        expect(mocked.update).toHaveBeenCalledWith(5, { title: 'Existing note', content: '<p>Old</p>', color: 'green', isPinned: true });
      });
  });

  test('returns to the dashboard when the note cannot be loaded', () => {
    mocked.get.mockRejectedValue(new Error('missing'));
    renderEditor('/notes/9');
    return screen.findByText('Dashboard page').then(() => screen.findByText(/could not open this note/i));
  });

  test('deletes an existing note after confirmation', () => {
    renderEditor('/notes/5');
    return screen
      .findByDisplayValue('Existing')
      .then(() => userEvent.click(screen.getByRole('button', { name: /^delete$/i })))
      .then(() => userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^delete$/i })))
      .then(() => screen.findByText('Dashboard page'))
      .then(() => expect(mocked.remove).toHaveBeenCalledWith(5));
  });

  test('leaves without asking when nothing changed', () => {
    renderEditor('/notes/new');
    return userEvent.click(screen.getByRole('button', { name: /back/i })).then(() => {
      expect(screen.getByText('Dashboard page')).toBeInTheDocument();
    });
  });

  test('asks before discarding unsaved changes', () => {
    renderEditor('/notes/new');
    return userEvent
      .type(screen.getByLabelText('Note title'), 'Draft')
      .then(() => userEvent.click(screen.getByRole('button', { name: /back/i })))
      .then(() => {
        expect(screen.getByRole('dialog', { name: /discard changes/i })).toBeInTheDocument();
        return userEvent.click(screen.getByRole('button', { name: /^discard$/i }));
      })
      .then(() => expect(screen.getByText('Dashboard page')).toBeInTheDocument());
  });

  test('Ctrl+S saves the note', () => {
    renderEditor('/notes/new');
    return userEvent
      .type(screen.getByLabelText('Note title'), 'Quick')
      .then(() => userEvent.keyboard('{Control>}s{/Control}'))
      .then(() => waitFor(() => expect(mocked.create).toHaveBeenCalledTimes(1)));
  });

  test('shows the word count', () => {
    renderEditor('/notes/new');
    return userEvent
      .type(screen.getByLabelText('Note content'), 'one two three')
      .then(() => expect(screen.getByText(/3 words/i)).toBeInTheDocument());
  });

  test('Ctrl+S does nothing until an existing note has loaded', () => {
    let finishLoad: (note: Note) => void = () => undefined;
    mocked.get.mockReturnValue(
      new Promise<Note>((resolve) => {
        finishLoad = resolve;
      }),
    );
    renderEditor('/notes/5');
    return userEvent
      .keyboard('{Control>}s{/Control}')
      .then(() => {
        expect(mocked.update).not.toHaveBeenCalled();
        expect(mocked.create).not.toHaveBeenCalled();
        finishLoad(existing);
        return screen.findByDisplayValue('Existing');
      })
      .then(() => userEvent.keyboard('{Control>}s{/Control}'))
      .then(() => waitFor(() => expect(mocked.update).toHaveBeenCalledTimes(1)));
  });

  test('opening another note replaces the editor content instead of keeping the old body', () => {
    const second: Note = { ...existing, id: 6, title: 'Second', content: '<p>Second body</p>', color: 'blue', isPinned: false };
    mocked.get.mockImplementation((noteId) => Promise.resolve(noteId === 6 ? second : existing));
    render(
      <ToastProvider>
        <MemoryRouter initialEntries={['/notes/5']}>
          <Link to="/notes/6">next note</Link>
          <Routes>
            <Route path="/" element={<p>Dashboard page</p>} />
            <Route path="/notes/:id" element={<NoteEditor />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>,
    );
    return screen
      .findByDisplayValue('<p>Old</p>')
      .then(() => userEvent.click(screen.getByRole('link', { name: /next note/i })))
      .then(() => screen.findByDisplayValue('<p>Second body</p>'))
      .then(() => {
        expect(screen.getByLabelText('Note title')).toHaveValue('Second');
        expect(screen.queryByDisplayValue('<p>Old</p>')).not.toBeInTheDocument();
        return save();
      })
      .then(() => waitFor(() => expect(mocked.update).toHaveBeenCalledTimes(1)))
      .then(() => {
        expect(mocked.update).toHaveBeenCalledWith(6, { title: 'Second', content: '<p>Second body</p>', color: 'blue', isPinned: false });
      });
  });
});
