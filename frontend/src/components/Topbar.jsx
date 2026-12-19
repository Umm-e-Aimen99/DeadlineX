import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from './Icon.jsx';
import { getInitials } from '../utils.js';

export default function Topbar({ user, theme, onToggleTheme, onMenu, onLogout }) {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [dropdown, setDropdown] = useState(false);

  // Pressing Enter in the search box opens the Tasks page with that search text
  function handleSearch(event) {
    event.preventDefault();
    if (search.trim()) navigate('/tasks?q=' + encodeURIComponent(search.trim()));
  }

  return (
    <header className="topbar">
      <button className="icon-btn menu-btn" onClick={onMenu} aria-label="Open menu">
        <Icon name="menu" />
      </button>

      <form className="search-box" onSubmit={handleSearch}>
        <Icon name="search" size={18} />
        <input
          placeholder="Search tasks by name or topic..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </form>

      <div className="topbar-right">
        <button className="icon-btn" onClick={onToggleTheme} aria-label="Toggle theme" title="Light / dark theme">
          <Icon name={theme === 'light' ? 'moon' : 'sun'} />
        </button>

        <div className="user-menu">
          <button className="user-btn" onClick={() => setDropdown(!dropdown)}>
            <span className="avatar">{getInitials(user && user.FullName)}</span>
            <span className="user-name">{user ? user.FullName : '...'}</span>
            <Icon name="chevronDown" size={16} />
          </button>
          {dropdown && (
            <div className="dropdown" onClick={() => setDropdown(false)}>
              <Link to="/profile">My profile</Link>
              <Link to="/settings">Settings</Link>
              <button onClick={onLogout}>Logout</button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
