import api from './api';
import type { Note, NoteInput } from '../types';

export interface ListParams {
  search?: string;
  pinned?: boolean;
}

const list = async (params: ListParams = {}): Promise<Note[]> => {
  const { data } = await api.get<{ data: { notes: Note[] } }>('/notes', {
    params: { search: params.search || undefined, pinned: params.pinned ? 'true' : undefined },
  });
  return data.data.notes;
};

const get = async (id: number): Promise<Note> => {
  const { data } = await api.get<{ data: { note: Note } }>(`/notes/${id}`);
  return data.data.note;
};

const create = async (input: NoteInput): Promise<Note> => {
  const { data } = await api.post<{ data: { note: Note } }>('/notes', input);
  return data.data.note;
};

const update = async (id: number, input: Partial<NoteInput>): Promise<Note> => {
  const { data } = await api.put<{ data: { note: Note } }>(`/notes/${id}`, input);
  return data.data.note;
};

const remove = async (id: number): Promise<void> => {
  await api.delete(`/notes/${id}`);
};

const exportAll = async (): Promise<NoteInput[]> => {
  const { data } = await api.get<{ data: { notes: NoteInput[] } }>('/notes/export');
  return data.data.notes;
};

const importMany = async (notes: NoteInput[]): Promise<number> => {
  const { data } = await api.post<{ data: { imported: number } }>('/notes/import', { notes });
  return data.data.imported;
};

const noteService = { list, get, create, update, remove, exportAll, importMany };

export default noteService;
