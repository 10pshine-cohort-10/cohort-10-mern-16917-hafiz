import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../src/context/AuthContext';
import { ThemeProvider } from '../src/context/ThemeContext';
import Profile from '../src/pages/Profile';
import noteService from '../src/services/noteService';
import type { Note, User } from '../src/types';

jest.mock('../src/services/noteService');

const mocked = noteService as jest.Mocked<typeof noteService>;
const user: User = { id: 1, name: 'Hafiz Faizan', email: 'h@example.com', createdAt: '2026-03-15T00:00:00Z' };
const note = (id: number, isPinned: boolean): Note => ({
  id,
  title: `n${id}`,
  content: '',
  color: 'default',
  isPinned,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
});

const renderProfile = (logout = jest.fn()) => {
  render(
    <ThemeProvider>
      <AuthContext.Provider value={{ user, loading: false, unavailable: false, login: jest.fn(), signup: jest.fn(), logout, retry: jest.fn() }}>
        <MemoryRouter initialEntries={['/profile']}>
          <Routes>
            <Route path="/profile" element={<Profile />} />
            <Route path="/login" element={<p>Login page</p>} />
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ThemeProvider>,
  );
  return logout;
};

describe('Profile page', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    localStorage.clear();
    mocked.list.mockResolvedValue([note(1, true), note(2, false), note(3, false)]);
  });

  test('shows the user details and note counts', () => {
    renderProfile();
    expect(screen.getByRole('heading', { name: 'Hafiz Faizan' })).toBeInTheDocument();
    expect(screen.getByText('h@example.com')).toBeInTheDocument();
    return screen.findByText('3').then(() => expect(screen.getByText('1')).toBeInTheDocument());
  });

  test('switches the theme', () => {
    renderProfile();
    return userEvent
      .click(screen.getByRole('button', { name: /dark/i }))
      .then(() => {
        expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
        expect(screen.getByRole('button', { name: /dark/i })).toHaveAttribute('aria-pressed', 'true');
        return userEvent.click(screen.getByRole('button', { name: /light/i }));
      })
      .then(() => expect(document.documentElement).toHaveAttribute('data-theme', 'light'));
  });

  test('logs the user out and goes to the login page', () => {
    const logout = renderProfile();
    return userEvent.click(screen.getByRole('button', { name: /log out/i })).then(() => {
      expect(logout).toHaveBeenCalledTimes(1);
      expect(screen.getByText('Login page')).toBeInTheDocument();
    });
  });

  test('still renders when the counts cannot be loaded', () => {
    mocked.list.mockRejectedValue(new Error('offline'));
    renderProfile();
    expect(screen.getByRole('heading', { name: 'Hafiz Faizan' })).toBeInTheDocument();
  });
});
