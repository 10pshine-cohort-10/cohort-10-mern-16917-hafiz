import api from './api';
import type { AuthResult, User } from '../types';

const login = async (email: string, password: string): Promise<AuthResult> => {
  const { data } = await api.post<{ data: AuthResult }>('/auth/login', { email, password });
  return data.data;
};

const signup = async (name: string, email: string, password: string): Promise<AuthResult> => {
  const { data } = await api.post<{ data: AuthResult }>('/auth/signup', { name, email, password });
  return data.data;
};

const me = async (): Promise<User> => {
  const { data } = await api.get<{ data: { user: User } }>('/auth/me');
  return data.data.user;
};

/** Best-effort notification so the server can log the activity. The token is passed explicitly because it is cleared right after. */
const logout = (token: string): Promise<void> =>
  api.post('/auth/logout', null, { headers: { Authorization: `Bearer ${token}` } }).then(() => undefined);

const authService = { login, signup, me, logout };

export default authService;
