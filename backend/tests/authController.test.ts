import { expect } from 'chai';
import sinon from 'sinon';
import type { NextFunction, Request, Response } from 'express';
import { login, logout, me, signup } from '../src/controllers/authController';
import authService from '../src/services/authService';
import AppError from '../src/utils/AppError';
import type { AuthRequest } from '../src/middlewares/authenticate';

const result = {
  user: { id: 1, name: 'Hafiz', email: 'h@x.com', createdAt: new Date() },
  token: 'jwt',
};

const fakeRes = () => {
  const res = { status: sinon.stub(), json: sinon.stub() };
  res.status.returns(res);
  return res;
};

describe('authController', () => {
  afterEach(() => sinon.restore());

  it('signup responds 201 with the created account', () => {
    sinon.stub(authService, 'signup').resolves(result);
    const res = fakeRes();
    const next = sinon.stub();
    const req = { body: { name: 'Hafiz', email: 'h@x.com', password: 'Password123' } };

    return signup(req as unknown as Request, res as unknown as Response, next as unknown as NextFunction).then(() => {
      expect(res.status.calledWith(201)).to.equal(true);
      expect(res.json.firstCall.args[0]).to.deep.include({ success: true, data: result });
      expect(next.called).to.equal(false);
    });
  });

  it('signup forwards service errors to the error handler', () => {
    const failure = new AppError('exists', 409);
    sinon.stub(authService, 'signup').rejects(failure);
    const res = fakeRes();
    const next = sinon.stub();
    const req = { body: { name: 'H', email: 'h@x.com', password: 'p' } };

    return signup(req as unknown as Request, res as unknown as Response, next as unknown as NextFunction).then(() => {
      expect(next.calledOnceWithExactly(failure)).to.equal(true);
      expect(res.json.called).to.equal(false);
    });
  });

  it('login responds with the token', () => {
    const stub = sinon.stub(authService, 'login').resolves(result);
    const res = fakeRes();
    const req = { body: { email: 'h@x.com', password: 'Password123' } };

    return login(req as unknown as Request, res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly('h@x.com', 'Password123')).to.equal(true);
      expect(res.json.firstCall.args[0].data.token).to.equal('jwt');
    });
  });

  it('login forwards a failed login', () => {
    const failure = new AppError('Invalid email or password', 401);
    sinon.stub(authService, 'login').rejects(failure);
    const next = sinon.stub();
    const req = { body: { email: 'h@x.com', password: 'bad' } };

    return login(req as unknown as Request, fakeRes() as unknown as Response, next as unknown as NextFunction).then(() => {
      expect(next.calledOnceWithExactly(failure)).to.equal(true);
    });
  });

  it('me returns the profile of the authenticated user', () => {
    const stub = sinon.stub(authService, 'getProfile').resolves(result.user);
    const res = fakeRes();
    const req = { userId: 1 } as AuthRequest;

    return me(req, res as unknown as Response, sinon.stub() as unknown as NextFunction).then(() => {
      expect(stub.calledOnceWithExactly(1)).to.equal(true);
      expect(res.json.firstCall.args[0].data.user.email).to.equal('h@x.com');
    });
  });

  it('me rejects a request without an authenticated user', () => {
    const next = sinon.stub();
    return me({} as AuthRequest, fakeRes() as unknown as Response, next as unknown as NextFunction).then(() => {
      expect((next.firstCall.args[0] as AppError).statusCode).to.equal(401);
    });
  });

  it('logout records the activity and confirms', () => {
    const stub = sinon.stub(authService, 'logout');
    const res = fakeRes();
    logout({ userId: 1 } as AuthRequest, res as unknown as Response, sinon.stub() as unknown as NextFunction);
    expect(stub.calledOnceWithExactly(1)).to.equal(true);
    expect(res.json.firstCall.args[0]).to.deep.equal({ success: true, message: 'Logged out' });
  });

  it('logout rejects an unauthenticated request', () => {
    const next = sinon.stub();
    logout({} as AuthRequest, fakeRes() as unknown as Response, next as unknown as NextFunction);
    expect((next.firstCall.args[0] as AppError).statusCode).to.equal(401);
  });
});
