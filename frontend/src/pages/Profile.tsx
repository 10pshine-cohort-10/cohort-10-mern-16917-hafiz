import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import noteService from '../services/noteService';
import { initials } from '../utils/format';

export default function Profile() {
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const [counts, setCounts] = useState<{ total: number; pinned: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    noteService
      .list()
      .then((notes) => {
        if (!cancelled) setCounts({ total: notes.length, pinned: notes.filter((n) => n.isPinned).length });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="profile">
      <h1>Your profile</h1>
      <div className="card profile-card">
        <span className="avatar avatar-lg">{initials(user.name)}</span>
        <div>
          <h2>{user.name}</h2>
          <p className="muted">{user.email}</p>
          <p className="muted small">
            Member since {new Date(user.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
          </p>
        </div>
      </div>

      <div className="stats">
        <div className="stat">
          <span className="stat-value">{counts?.total ?? '–'}</span>
          <span className="stat-label">Total notes</span>
        </div>
        <div className="stat">
          <span className="stat-value">{counts?.pinned ?? '–'}</span>
          <span className="stat-label">Pinned</span>
        </div>
      </div>

      <div className="card">
        <h3>Appearance</h3>
        <p className="muted small">Choose how Notely looks on this device.</p>
        <div className="segmented" role="group" aria-label="Theme">
          {(['light', 'dark'] as const).map((t) => (
            <button key={t} type="button" aria-pressed={theme === t} className={theme === t ? 'is-active' : ''} onClick={() => setTheme(t)}>
              <Icon name={t === 'light' ? 'sun' : 'moon'} size={16} /> {t === 'light' ? 'Light' : 'Dark'}
            </button>
          ))}
        </div>
      </div>

      <button type="button" className="btn btn-danger-outline" onClick={handleLogout}>
        <Icon name="logout" size={18} /> Log out
      </button>
    </div>
  );
}
