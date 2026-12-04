import { expect } from 'chai';
import http from 'http';
import type { AddressInfo } from 'net';
import jwt from 'jsonwebtoken';
import { io as connect } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import env from '../src/config/env';
import { NOTES_CHANGED, closeRealtime, initRealtime, notifyNotesChanged } from '../src/realtime/socket';

const tokenFor = (userId: number): string => jwt.sign({ sub: String(userId) }, env.jwt.secret, { expiresIn: '1h' });

const once = <T>(socket: Socket, event: string): Promise<T> =>
  new Promise((resolve) => {
    socket.once(event, (payload: T) => resolve(payload));
  });

const silence = (socket: Socket, ms: number): Promise<boolean> =>
  new Promise((resolve) => {
    let received = false;
    socket.once(NOTES_CHANGED, () => {
      received = true;
    });
    setTimeout(() => resolve(received), ms);
  });

describe('realtime (Socket.IO)', () => {
  let server: http.Server;
  let url: string;
  const clients: Socket[] = [];

  const client = (token?: string): Socket => {
    const socket = connect(url, { auth: token ? { token } : {}, transports: ['websocket'], reconnection: false });
    clients.push(socket);
    return socket;
  };

  beforeEach(
    () =>
      new Promise<void>((resolve) => {
        server = http.createServer();
        initRealtime(server);
        server.listen(0, () => {
          url = `http://localhost:${(server.address() as AddressInfo).port}`;
          resolve();
        });
      }),
  );

  afterEach(() => {
    clients.splice(0).forEach((socket) => socket.close());
    return closeRealtime();
  });

  it('delivers a change event to the owner of the notes', () => {
    const socket = client(tokenFor(1));
    return once(socket, 'connect')
      .then(() => {
        const received = once<{ type: string; noteId: number }>(socket, NOTES_CHANGED);
        notifyNotesChanged(1, { type: 'created', noteId: 9 });
        return received;
      })
      .then((change) => expect(change).to.deep.equal({ type: 'created', noteId: 9 }));
  });

  it('does not leak events to other users', () => {
    const owner = client(tokenFor(1));
    const other = client(tokenFor(2));
    return Promise.all([once(owner, 'connect'), once(other, 'connect')])
      .then(() => {
        const leaked = silence(other, 150);
        notifyNotesChanged(1, { type: 'deleted', noteId: 3 });
        return leaked;
      })
      .then((leaked) => expect(leaked).to.equal(false));
  });

  it('rejects a connection without a token', () => {
    const socket = client();
    return once<Error>(socket, 'connect_error').then((error) => expect(error.message).to.equal('Authentication required'));
  });

  it('rejects a connection with an invalid token', () => {
    const socket = client('not-a-jwt');
    return once<Error>(socket, 'connect_error').then((error) => expect(error.message).to.equal('Invalid token'));
  });

  it('notifying without a running server is a harmless no-op', () =>
    closeRealtime().then(() => {
      expect(() => notifyNotesChanged(1, { type: 'updated' })).to.not.throw();
    }));
});
