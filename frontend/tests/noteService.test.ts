import api from '../src/services/api';
import noteService from '../src/services/noteService';

jest.mock('../src/services/api');

const mockedApi = api as jest.Mocked<typeof api>;

describe('noteService', () => {
  beforeEach(() => jest.resetAllMocks());

  test('list sends the search and pinned filters as query params', () => {
    mockedApi.get.mockResolvedValue({ data: { data: { notes: [{ id: 1 }] } } });
    return noteService.list({ search: 'milk', pinned: true }).then((notes) => {
      expect(mockedApi.get).toHaveBeenCalledWith('/notes', { params: { search: 'milk', pinned: 'true' } });
      expect(notes).toEqual([{ id: 1 }]);
    });
  });

  test('list omits empty filters', () => {
    mockedApi.get.mockResolvedValue({ data: { data: { notes: [] } } });
    return noteService.list().then(() => {
      expect(mockedApi.get).toHaveBeenCalledWith('/notes', { params: { search: undefined, pinned: undefined } });
    });
  });

  test('get, create, update and remove call the matching endpoints', () => {
    mockedApi.get.mockResolvedValue({ data: { data: { note: { id: 3 } } } });
    mockedApi.post.mockResolvedValue({ data: { data: { note: { id: 4 } } } });
    mockedApi.put.mockResolvedValue({ data: { data: { note: { id: 3 } } } });
    mockedApi.delete.mockResolvedValue({ data: {} });
    const input = { title: 'T', content: '', color: 'default' as const, isPinned: false };

    return noteService
      .get(3)
      .then((note) => expect(note.id).toBe(3))
      .then(() => noteService.create(input))
      .then((note) => expect(note.id).toBe(4))
      .then(() => noteService.update(3, { title: 'New' }))
      .then(() => noteService.remove(3))
      .then(() => {
        expect(mockedApi.get).toHaveBeenCalledWith('/notes/3');
        expect(mockedApi.post).toHaveBeenCalledWith('/notes', input);
        expect(mockedApi.put).toHaveBeenCalledWith('/notes/3', { title: 'New' });
        expect(mockedApi.delete).toHaveBeenCalledWith('/notes/3');
      });
  });

  test('export and import use the portable endpoints', () => {
    mockedApi.get.mockResolvedValue({ data: { data: { notes: [{ title: 'A' }] } } });
    mockedApi.post.mockResolvedValue({ data: { data: { imported: 2 } } });
    return noteService
      .exportAll()
      .then((notes) => expect(notes).toHaveLength(1))
      .then(() => noteService.importMany([]))
      .then((count) => {
        expect(count).toBe(2);
        expect(mockedApi.get).toHaveBeenCalledWith('/notes/export');
        expect(mockedApi.post).toHaveBeenCalledWith('/notes/import', { notes: [] });
      });
  });
});
