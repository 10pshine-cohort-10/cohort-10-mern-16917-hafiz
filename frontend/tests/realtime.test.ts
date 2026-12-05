import { io } from 'socket.io-client';
import { NOTES_CHANGED, connectRealtime } from '../src/services/realtime';

type Listener = (...args: unknown[]) => void;

const fakeSocket = () => {
  const listeners = new Map<string, Listener[]>();
  return {
    on: jest.fn((event: string, listener: Listener) => {
      listeners.set(event, [...(listeners.get(event) ?? []), listener]);
    }),
    off: jest.fn((event: string, listener: Listener) => {
      listeners.set(event, (listeners.get(event) ?? []).filter((l) => l !== listener));
    }),
    close: jest.fn(),
    emit: (event: string, ...args: unknown[]) => (listeners.get(event) ?? []).forEach((l) => l(...args)),
    count: (event: string) => (listeners.get(event) ?? []).length,
  };
};

jest.mock('socket.io-client', () => ({ io: jest.fn() }));

const mockedIo = io as unknown as jest.Mock;

describe('connectRealtime', () => {
  beforeEach(() => jest.resetAllMocks());

  test('connects with the session token', () => {
    mockedIo.mockReturnValue(fakeSocket());
    connectRealtime('tok', { onChange: jest.fn() });
    expect(mockedIo).toHaveBeenCalledWith(expect.objectContaining({ auth: { token: 'tok' } }));
  });

  test('calls onChange when notes change', () => {
    const socket = fakeSocket();
    mockedIo.mockReturnValue(socket);
    const onChange = jest.fn();
    connectRealtime('tok', { onChange });
    socket.emit(NOTES_CHANGED, { type: 'created', noteId: 1 });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test('reports the connection status', () => {
    const socket = fakeSocket();
    mockedIo.mockReturnValue(socket);
    const onStatus = jest.fn();
    connectRealtime('tok', { onChange: jest.fn(), onStatus });

    socket.emit('connect');
    socket.emit('connect_error', new Error('denied'));
    socket.emit('disconnect');

    expect(onStatus.mock.calls.map(([connected]) => connected)).toEqual([true, false, false]);
  });

  test('works without a status handler', () => {
    const socket = fakeSocket();
    mockedIo.mockReturnValue(socket);
    connectRealtime('tok', { onChange: jest.fn() });
    expect(() => socket.emit('connect')).not.toThrow();
  });

  test('the returned function removes every listener and closes the socket', () => {
    const socket = fakeSocket();
    mockedIo.mockReturnValue(socket);
    const disconnect = connectRealtime('tok', { onChange: jest.fn() });

    disconnect();

    ['connect', 'disconnect', 'connect_error', NOTES_CHANGED].forEach((event) => expect(socket.count(event)).toBe(0));
    expect(socket.close).toHaveBeenCalledTimes(1);
  });
});
