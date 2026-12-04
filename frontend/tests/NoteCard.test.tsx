import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NoteCard } from '../src/components/NoteCard';
import type { Note } from '../src/types';

const note: Note = {
  id: 1,
  title: 'Groceries',
  content: '<p>Milk &amp; eggs</p>',
  color: 'blue',
  isPinned: false,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('NoteCard', () => {
  test('shows the title and a plain-text preview', () => {
    render(<NoteCard note={note} onOpen={jest.fn()} onTogglePin={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText('Groceries')).toBeInTheDocument();
    expect(screen.getByText('Milk & eggs')).toBeInTheDocument();
  });

  test('fires the open, pin and delete callbacks', async () => {
    const onOpen = jest.fn();
    const onTogglePin = jest.fn();
    const onDelete = jest.fn();
    render(<NoteCard note={note} onOpen={onOpen} onTogglePin={onTogglePin} onDelete={onDelete} />);

    await userEvent.click(screen.getByRole('button', { name: /open note groceries/i }));
    await userEvent.click(screen.getByRole('button', { name: /pin note/i }));
    await userEvent.click(screen.getByRole('button', { name: /delete note/i }));

    expect(onOpen).toHaveBeenCalledWith(note);
    expect(onTogglePin).toHaveBeenCalledWith(note);
    expect(onDelete).toHaveBeenCalledWith(note);
  });

  test('labels a pinned note as pinned', () => {
    render(<NoteCard note={{ ...note, isPinned: true }} onOpen={jest.fn()} onTogglePin={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByRole('button', { name: /unpin note/i })).toHaveAttribute('aria-pressed', 'true');
  });

  test('shows a placeholder for empty content', () => {
    render(<NoteCard note={{ ...note, content: '<p></p>' }} onOpen={jest.fn()} onTogglePin={jest.fn()} onDelete={jest.fn()} />);
    expect(screen.getByText('Empty note')).toBeInTheDocument();
  });
});
