import { expect } from 'chai';
import sinon from 'sinon';
import { Op } from 'sequelize';
import noteRepository from '../src/repositories/noteRepository';
import Note from '../src/models/Note';

interface FindAllOptions {
  where: Record<symbol | string, unknown>;
  order: unknown;
}

const data = { title: 'T', content: '<p>c</p>', color: 'blue' as const, isPinned: true };
const fakeNote = (overrides: Record<string, unknown> = {}): Note =>
  ({ update: sinon.stub().resolves({}), destroy: sinon.stub().resolves(), ...overrides }) as unknown as Note;

describe('noteRepository', () => {
  afterEach(() => sinon.restore());

  describe('findAllByUser', () => {
    it('scopes the query to the user and puts pinned, most recently updated notes first', () => {
      const stub = sinon.stub(Note, 'findAll').resolves([]);
      return noteRepository.findAllByUser(7).then(() => {
        const options = stub.firstCall.args[0] as unknown as FindAllOptions;
        expect(options.where).to.deep.equal({ userId: 7 });
        expect(options.order).to.deep.equal([
          ['isPinned', 'DESC'],
          ['updatedAt', 'DESC'],
        ]);
      });
    });

    it('adds the pinned filter', () => {
      const stub = sinon.stub(Note, 'findAll').resolves([]);
      return noteRepository.findAllByUser(7, { pinned: true }).then(() => {
        const options = stub.firstCall.args[0] as unknown as FindAllOptions;
        expect(options.where[Op.and]).to.deep.equal([{ userId: 7 }, { isPinned: true }]);
      });
    });

    it('searches title and content with a LIKE pattern', () => {
      const stub = sinon.stub(Note, 'findAll').resolves([]);
      return noteRepository.findAllByUser(7, { search: 'milk' }).then(() => {
        const options = stub.firstCall.args[0] as unknown as FindAllOptions;
        const conditions = options.where[Op.and] as Record<symbol, unknown>[];
        expect(conditions[0]).to.deep.equal({ userId: 7 });
        expect(conditions[1][Op.or]).to.deep.equal([
          { title: { [Op.like]: '%milk%' } },
          { content: { [Op.like]: '%milk%' } },
        ]);
      });
    });

    it('escapes LIKE wildcards typed by the user', () => {
      const stub = sinon.stub(Note, 'findAll').resolves([]);
      return noteRepository.findAllByUser(7, { search: '50%_off\\' }).then(() => {
        const options = stub.firstCall.args[0] as unknown as FindAllOptions;
        const conditions = options.where[Op.and] as Record<symbol, unknown>[];
        const firstClause = (conditions[1][Op.or] as { title: Record<symbol, string> }[])[0];
        expect(firstClause.title[Op.like]).to.equal('%50\\%\\_off\\\\%');
      });
    });

    it('combines search and pinned filters', () => {
      const stub = sinon.stub(Note, 'findAll').resolves([]);
      return noteRepository.findAllByUser(7, { search: 'a', pinned: true }).then(() => {
        const options = stub.firstCall.args[0] as unknown as FindAllOptions;
        expect(options.where[Op.and] as unknown[]).to.have.length(3);
      });
    });
  });

  it('findOne requires both the note id and the owner', () => {
    const stub = sinon.stub(Note, 'findOne').resolves(null);
    return noteRepository.findOne(3, 7).then((result) => {
      expect(result).to.equal(null);
      expect(stub.firstCall.args[0]).to.deep.equal({ where: { id: 3, userId: 7 } });
    });
  });

  it('create stores the note for the given user', () => {
    const stub = sinon.stub(Note, 'create').resolves(fakeNote());
    return noteRepository.create(7, data).then(() => {
      expect(stub.firstCall.args[0]).to.deep.equal({ userId: 7, ...data });
    });
  });

  it('update changes only the given fields', () => {
    const note = fakeNote();
    return noteRepository.update(note, { title: 'New' }).then(() => {
      expect((note.update as sinon.SinonStub).calledOnceWithExactly({ title: 'New' })).to.equal(true);
    });
  });

  it('remove destroys the note', () => {
    const note = fakeNote();
    return noteRepository.remove(note).then(() => {
      expect((note.destroy as sinon.SinonStub).calledOnce).to.equal(true);
    });
  });

  it('bulkCreate attaches the user to every imported note', () => {
    const stub = sinon.stub(Note, 'bulkCreate').resolves([]);
    return noteRepository.bulkCreate(7, [data, { ...data, title: 'U' }]).then(() => {
      const rows = stub.firstCall.args[0] as unknown as { userId: number; title: string }[];
      expect(rows.map((r) => r.userId)).to.deep.equal([7, 7]);
      expect(rows.map((r) => r.title)).to.deep.equal(['T', 'U']);
    });
  });
});
