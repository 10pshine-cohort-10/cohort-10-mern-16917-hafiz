import api from '../src/services/api';
import authService from '../src/services/authService';

jest.mock('../src/services/api');

const mockedApi = api as jest.Mocked<typeof api>;

describe('authService', () => {
  beforeEach(() => jest.resetAllMocks());

  test('login and signup return the unwrapped auth result', () => {
    const result = { user: { id: 1 }, token: 't' };
    mockedApi.post.mockResolvedValue({ data: { data: result } });
    return authService
      .login('h@x.com', 'Password123')
      .then((r) => {
        expect(r).toBe(result);
        expect(mockedApi.post).toHaveBeenCalledWith('/auth/login', { email: 'h@x.com', password: 'Password123' });
      })
      .then(() => authService.signup('Hafiz', 'h@x.com', 'Password123'))
      .then(() => expect(mockedApi.post).toHaveBeenCalledWith('/auth/signup', { name: 'Hafiz', email: 'h@x.com', password: 'Password123' }));
  });

  test('me returns the current user', () => {
    mockedApi.get.mockResolvedValue({ data: { data: { user: { id: 1, name: 'Hafiz' } } } });
    return authService.me().then((user) => {
      expect(user).toEqual({ id: 1, name: 'Hafiz' });
      expect(mockedApi.get).toHaveBeenCalledWith('/auth/me');
    });
  });

  test('logout sends the explicit token so it still works after the local session is cleared', () => {
    mockedApi.post.mockResolvedValue({ data: {} });
    return authService.logout('old-token').then((value) => {
      expect(value).toBeUndefined();
      expect(mockedApi.post).toHaveBeenCalledWith('/auth/logout', null, { headers: { Authorization: 'Bearer old-token' } });
    });
  });
});
