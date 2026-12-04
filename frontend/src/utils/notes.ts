import { NOTE_COLORS } from '../types';
import type { Note, NoteInput } from '../types';

export type SortKey = 'updated' | 'created' | 'title';

export const SORT_OPTIONS: { value: SortKey; label: string }[] = [
  { value: 'updated', label: 'Recently updated' },
  { value: 'created', label: 'Newest first' },
  { value: 'title', label: 'Title A to Z' },
];

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
export const MAX_IMPORT_NOTES = 500;
export const TITLE_FORBIDDEN = /[<>]/;

const time = (iso: string): number => new Date(iso).getTime();

/** Returns a sorted copy. The server already returns "recently updated", so that key keeps the order. */
export const sortNotes = (notes: Note[], key: SortKey): Note[] => {
  const copy = [...notes];
  if (key === 'created') copy.sort((a, b) => time(b.createdAt) - time(a.createdAt));
  if (key === 'title') copy.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }));
  return copy;
};

export const isToday = (iso: string, now: Date = new Date()): boolean =>
  new Date(iso).toDateString() === now.toDateString();

/** Turns one entry of an imported file into a safe NoteInput, or null when it is not a note. */
export const toImportable = (value: unknown): NoteInput | null => {
  if (typeof value !== 'object' || value === null) return null;
  const item = value as Record<string, unknown>;
  const title = typeof item.title === 'string' ? item.title.replace(/[<>]/g, '').trim().slice(0, 255) : '';
  return {
    title: title || 'Untitled',
    content: typeof item.content === 'string' ? item.content : '',
    color: NOTE_COLORS.find((c) => c === item.color) ?? 'default',
    isPinned: item.isPinned === true,
  };
};

/** Extracts the notes array from either `{ notes: [...] }` or a bare array. */
export const parseImportFile = (text: string): NoteInput[] => {
  const parsed: unknown = JSON.parse(text);
  const raw = Array.isArray(parsed) ? parsed : (parsed as { notes?: unknown } | null)?.notes;
  if (!Array.isArray(raw)) throw new SyntaxError('Not a notes export');
  const items = raw.map(toImportable).filter((n): n is NoteInput => n !== null).slice(0, MAX_IMPORT_NOTES);
  if (items.length === 0) throw new SyntaxError('No notes found');
  return items;
};
