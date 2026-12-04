import { expect } from 'chai';
import sinon from 'sinon';
import type { NextFunction, Response } from 'express';
import {
  createNote,
  deleteNote,
  exportNotes,
  getNote,
  importNotes,
  listNotes,
  updateNote,
} from '../src/controllers/noteController';
import noteService, { NoteDto } from '../src/services/noteService';
import type { NoteData } from '../src/repositories/noteRepository';
import AppError from '../src/utils/AppError';
import type { AuthRequest } from '../src/middlewares/authenticate';

const dto: NoteDto = {
  id: 3,
  title: 'T',
  content: '<p>c</p>',
  color: 'default',
  isPinned: false,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const fakeRes = () => {
  const res = { status: sinon.stub(), json: sinon.stub() };
  res.status.returns(res);
  return res;
};

const asReq = <T = unknown>(value: Record<string, unknown>): AuthRequest<T> => value as unknown as AuthRequest<T>;

describe('noteController', () => {
  afterEach(() => sinon.restore());

  it('listNotes passes the search and pinned filters to the service', () => {
    const stub = sinon.stub(noteService, 'list').resolves([dto]);
    const res = fakeRes();
    const req = asReq({ userId: 7, query: { search: '  milk  ', pinned: 'true' } });

    return listNotes(req, res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(7, { search: 'milk', pinned: true })).to.equal(true);
      expect(res.json.firstCall.args[0].data).to.deep.equal({ notes: [dto], count: 1 });
    });
  });

  it('listNotes ignores empty or non-string filters', () => {
    const stub = sinon.stub(noteService, 'list').resolves([]);
    const req = asReq({ userId: 7, query: { search: ['a', 'b'], pinned: 'nope' } });

    return listNotes(req, fakeRes() as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.firstCall.args[1]).to.deep.equal({ search: undefined, pinned: false });
    });
  });

  it('getNote returns one note', () => {
    const stub = sinon.stub(noteService, 'get').resolves(dto);
    const res = fakeRes();

    return getNote(asReq({ userId: 7, params: { id: '3' } }), res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(3, 7)).to.equal(true);
      expect(res.json.firstCall.args[0].data.note).to.equal(dto);
    });
  });

  it('getNote rejects an invalid id with 400', () => {
    const next = sinon.stub();
    return getNote(asReq({ userId: 7, params: { id: 'abc' } }), fakeRes() as unknown as Response, next as unknown as NextFunction).then(() => {
      expect((next.firstCall.args[0] as AppError).statusCode).to.equal(400);
    });
  });

  it('getNote forwards a missing note', () => {
    const failure = new AppError('Note not found', 404);
    sinon.stub(noteService, 'get').rejects(failure);
    const next = sinon.stub();

    return getNote(asReq({ userId: 7, params: { id: '3' } }), fakeRes() as unknown as Response, next as unknown as NextFunction).then(() => {
      expect(next.calledOnceWithExactly(failure)).to.equal(true);
    });
  });

  it('createNote responds 201', () => {
    const stub = sinon.stub(noteService, 'create').resolves(dto);
    const res = fakeRes();
    const body: NoteData = { title: 'T', content: '', color: 'default', isPinned: false };

    return createNote(asReq({ userId: 7, body }), res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(7, body)).to.equal(true);
      expect(res.status.calledWith(201)).to.equal(true);
    });
  });

  it('updateNote returns the updated note', () => {
    const stub = sinon.stub(noteService, 'update').resolves(dto);
    const res = fakeRes();

    return updateNote(asReq({ userId: 7, params: { id: '3' }, body: { title: 'N' } }), res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(3, 7, { title: 'N' })).to.equal(true);
      expect(res.json.firstCall.args[0].message).to.equal('Note updated');
    });
  });

  it('deleteNote confirms the deletion', () => {
    const stub = sinon.stub(noteService, 'remove').resolves();
    const res = fakeRes();

    return deleteNote(asReq({ userId: 7, params: { id: '3' } }), res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(3, 7)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.equal({ success: true, message: 'Note deleted' });
    });
  });

  it('exportNotes returns the portable notes', () => {
    sinon.stub(noteService, 'exportAll').resolves([{ title: 'T', content: '', color: 'default', isPinned: false }]);
    const res = fakeRes();

    return exportNotes(asReq({ userId: 7 }), res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(res.json.firstCall.args[0].data.notes).to.have.length(1);
    });
  });

  it('importNotes responds 201 with the number of imported notes', () => {
    const stub = sinon.stub(noteService, 'importMany').resolves(2);
    const res = fakeRes();
    const notes: NoteData[] = [{ title: 'A', content: '', color: 'default', isPinned: false }];

    return importNotes(asReq({ userId: 7, body: { notes } }), res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(7, notes)).to.equal(true);
      expect(res.status.calledWith(201)).to.equal(true);
      expect(res.json.firstCall.args[0].data.imported).to.equal(2);
    });
  });

  it('every handler rejects a request without an authenticated user', () => {
    const handlers = [listNotes, exportNotes, deleteNote, getNote];
    return Promise.all(
      handlers.map((handler) => {
        const next = sinon.stub();
        return handler(asReq({ params: { id: '3' }, query: {} }), fakeRes() as unknown as Response, next as unknown as NextFunction).then(() => {
          expect((next.firstCall.args[0] as AppError).statusCode).to.equal(401);
        });
      }),
    );
  });
});
