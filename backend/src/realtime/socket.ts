import type { Server as HttpServer } from 'http';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { Server } from 'socket.io';
import env from '../config/env';
import logger from '../config/logger';

export const NOTES_CHANGED = 'notes:changed';

export interface NotesChange {
  type: 'created' | 'updated' | 'deleted' | 'imported';
  noteId?: number;
}

let io: Server | null = null;

const roomFor = (userId: number): string => `user:${userId}`;

/** Attaches Socket.IO to the HTTP server. Clients must present a valid JWT and only receive their own events. */
export const initRealtime = (httpServer: HttpServer): Server => {
  const server = new Server(httpServer, { cors: { origin: env.clientUrl, credentials: true } });

  server.use((socket, next) => {
    const token: unknown = socket.handshake.auth?.token;
    if (typeof token !== 'string' || token === '') {
      next(new Error('Authentication required'));
      return;
    }
    try {
      const payload = jwt.verify(token, env.jwt.secret) as JwtPayload;
      socket.data.userId = Number(payload.sub);
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  server.on('connection', (socket) => {
    const userId = socket.data.userId as number;
    void socket.join(roomFor(userId));
    logger.info({ userId }, 'Realtime client connected');
    socket.on('disconnect', () => logger.info({ userId }, 'Realtime client disconnected'));
  });

  io = server;
  return server;
};

/** Tells every open session of the user that their notes changed. Does nothing when realtime is not running. */
export const notifyNotesChanged = (userId: number, change: NotesChange): void => {
  io?.to(roomFor(userId)).emit(NOTES_CHANGED, change);
};

export const closeRealtime = (): Promise<void> =>
  new Promise((resolve, reject) => {
    if (!io) {
      resolve();
      return;
    }
    const server = io;
    io = null;
    // Closing Socket.IO also closes the underlying HTTP server.
    server.close((error) => (error ? reject(error) : resolve()));
  });
