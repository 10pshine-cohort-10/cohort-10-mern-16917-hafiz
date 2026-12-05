import { io } from 'socket.io-client';

export const NOTES_CHANGED = 'notes:changed';

export interface RealtimeHandlers {
  /** Called whenever the user's notes changed, from this tab or any other session. */
  onChange: () => void;
  /** Called with true once the live connection is open and false when it drops. */
  onStatus?: (connected: boolean) => void;
}

/** Opens an authenticated Socket.IO connection and returns a function that closes it. */
export const connectRealtime = (token: string, handlers: RealtimeHandlers): (() => void) => {
  const socket = io({ auth: { token }, transports: ['websocket', 'polling'] });

  const markConnected = (): void => handlers.onStatus?.(true);
  const markDisconnected = (): void => handlers.onStatus?.(false);

  socket.on('connect', markConnected);
  socket.on('disconnect', markDisconnected);
  socket.on('connect_error', markDisconnected);
  socket.on(NOTES_CHANGED, handlers.onChange);

  return () => {
    socket.off('connect', markConnected);
    socket.off('disconnect', markDisconnected);
    socket.off('connect_error', markDisconnected);
    socket.off(NOTES_CHANGED, handlers.onChange);
    socket.close();
  };
};
