// Layout.jsx - sidebar + top bar shown on every private page.
// It also loads the logged-in user and the unread message count once,
// and shares them with the pages through the Outlet "context".
import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { api, clearSession } from '../api.js';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';

export default function Layout() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [unread, setUnread] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false); // mobile sidebar
  const [theme, setTheme] = useState(document.documentElement.getAttribute('data-theme') || 'light');

  function loadUser() {
    api.get('/profile').then(setUser).catch(() => {});
  }
  function loadUnread() {
    api.get('/messages/unread-count').then((data) => setUnread(data.unread)).catch(() => {});
  }

  useEffect(() => {
    loadUser();
    loadUnread();
    // check for new messages (e.g. Classroom imports) every 30 seconds
    const timer = setInterval(loadUnread, 30000);
    return () => clearInterval(timer);
  }, []);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    try { localStorage.setItem('deadlinex_theme', next); } catch (e) {}
  }

  function logout() {
    clearSession(); // token + cached data gone
    setUser(null);  // user state gone
    window.location.replace('/login'); // full reload also wipes everything kept in memory
  }

  return (
    <div className="app-shell">
      <Sidebar isAdmin={Boolean(user && user.Role === 'Admin')} unread={unread} open={menuOpen} onClose={() => setMenuOpen(false)} onLogout={logout} />
      {menuOpen && <div className="backdrop" onClick={() => setMenuOpen(false)} />}
      <div className="app-main">
        <Topbar
          user={user}
          theme={theme}
          onToggleTheme={toggleTheme}
          onMenu={() => setMenuOpen(true)}
          onLogout={logout}
        />
        <main className="page">
          {/* The current page appears here and can use these values */}
          <Outlet context={{ user, loadUser, unread, loadUnread, theme, toggleTheme, logout }} />
        </main>
      </div>
    </div>
  );
}
