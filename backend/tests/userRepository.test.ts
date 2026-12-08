import { expect } from 'chai';
import sinon from 'sinon';
import userRepository from '../src/repositories/userRepository';
import User from '../src/models/User';

describe('userRepository', () => {
  afterEach(() => sinon.restore());

  it('findByEmail looks the user up by email', () => {
    const stub = sinon.stub(User, 'findOne').resolves(null);
    return userRepository.findByEmail('a@b.co').then((result) => {
      expect(result).to.equal(null);
      expect(stub.firstCall.args[0]).to.deep.equal({ where: { email: 'a@b.co' } });
    });
  });

  it('findById looks the user up by primary key', () => {
    const user = { id: 4 } as unknown as User;
    const stub = sinon.stub(User, 'findByPk').resolves(user);
    return userRepository.findById(4).then((result) => {
      expect(result).to.equal(user);
      expect(stub.calledOnceWithExactly(4)).to.equal(true);
    });
  });

  it('create persists the new user', () => {
    const input = { name: 'Hafiz', email: 'h@x.com', password: 'hash' };
    const stub = sinon.stub(User, 'create').resolves({ id: 1 } as unknown as User);
    return userRepository.create(input).then(() => {
      expect(stub.calledOnceWithExactly(input)).to.equal(true);
    });
  });
});
