import { ImportLimitError, isToday, parseImportFile, sortNotes, toImportable } from '../src/utils/notes';
import type { Note } from '../src/types';

const note = (overrides: Partial<Note>): Note => ({
  id: 1,
  title: 'A',
  content: '',
  color: 'default',
  isPinned: false,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  ...overrides,
});

describe('sortNotes', () => {
  const a = note({ id: 1, title: 'banana', createdAt: '2026-01-01T00:00:00Z' });
  const b = note({ id: 2, title: 'Apple', createdAt: '2026-03-01T00:00:00Z' });
  const c = note({ id: 3, title: 'cherry', createdAt: '2026-02-01T00:00:00Z' });

  test('keeps the server order for recently updated', () => {
    expect(sortNotes([a, b, c], 'updated').map((n) => n.id)).toEqual([1, 2, 3]);
  });

  test('sorts newest first by creation date', () => {
    expect(sortNotes([a, b, c], 'created').map((n) => n.id)).toEqual([2, 3, 1]);
  });

  test('sorts titles alphabetically ignoring case', () => {
    expect(sortNotes([a, b, c], 'title').map((n) => n.title)).toEqual(['Apple', 'banana', 'cherry']);
  });

  test('does not mutate the input', () => {
    const input = [a, b, c];
    sortNotes(input, 'title');
    expect(input.map((n) => n.id)).toEqual([1, 2, 3]);
  });
});

describe('isToday', () => {
  test('compares calendar days', () => {
    const now = new Date(2026, 5, 10, 15, 0, 0);
    expect(isToday(new Date(2026, 5, 10, 1, 0, 0).toISOString(), now)).toBe(true);
    expect(isToday(new Date(2026, 5, 9, 23, 0, 0).toISOString(), now)).toBe(false);
  });
});

describe('toImportable', () => {
  test('rejects values that are not objects', () => {
    expect(toImportable(null)).toBeNull();
    expect(toImportable('text')).toBeNull();
  });

  test('fills defaults and validates the colour', () => {
    expect(toImportable({ title: 'Hi', color: 'neon' })).toEqual({
      title: 'Hi',
      content: '',
      color: 'default',
      isPinned: false,
    });
  });

  test('removes angle brackets from titles and falls back to Untitled', () => {
    expect(toImportable({ title: '<b>Plan</b>' })?.title).toBe('bPlan/b');
    expect(toImportable({ title: '<>' })?.title).toBe('Untitled');
  });

  test('caps the title length', () => {
    expect(toImportable({ title: 'x'.repeat(400) })?.title).toHaveLength(255);
  });
});

describe('toImportable entries that are not notes', () => {
  test('rejects arrays and objects without any note field', () => {
    expect(toImportable([])).toBeNull();
    expect(toImportable({})).toBeNull();
    expect(toImportable({ other: 1 })).toBeNull();
  });

  test('accepts an object with at least one supported field', () => {
    expect(toImportable({ isPinned: true })).toEqual({ title: 'Untitled', content: '', color: 'default', isPinned: true });
    expect(toImportable({ content: '<p>x</p>' })?.content).toBe('<p>x</p>');
  });
});

describe('parseImportFile', () => {
  test('accepts a wrapped export and a bare array', () => {
    expect(parseImportFile('{"notes":[{"title":"A"}]}').notes).toHaveLength(1);
    expect(parseImportFile('[{"title":"A"},{"title":"B"}]').notes).toHaveLength(2);
  });

  test('reports how many entries were not notes', () => {
    const result = parseImportFile('[{"title":"A"},{},[],{"other":1}]');
    expect(result.notes).toHaveLength(1);
    expect(result.skipped).toBe(3);
  });

  test('rejects invalid JSON, missing arrays and files without any note', () => {
    expect(() => parseImportFile('not json')).toThrow(SyntaxError);
    expect(() => parseImportFile('{"foo":1}')).toThrow(SyntaxError);
    expect(() => parseImportFile('{"notes":[]}')).toThrow(SyntaxError);
    expect(() => parseImportFile('{"notes":[{},[]]}')).toThrow(SyntaxError);
    expect(() => parseImportFile('null')).toThrow(SyntaxError);
  });

  test('imports exactly 500 notes', () => {
    const file = JSON.stringify({ notes: Array.from({ length: 500 }, (_, i) => ({ title: `n${i}` })) });
    expect(parseImportFile(file).notes).toHaveLength(500);
  });

  test('refuses more than 500 notes instead of silently dropping the rest', () => {
    const file = JSON.stringify({ notes: Array.from({ length: 501 }, (_, i) => ({ title: `n${i}` })) });
    expect(() => parseImportFile(file)).toThrow(ImportLimitError);
    try {
      parseImportFile(file);
    } catch (error) {
      expect((error as ImportLimitError).count).toBe(501);
    }
  });
});
