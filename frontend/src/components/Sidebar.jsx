import { NavLink } from 'react-router-dom';
import Icon from './Icon.jsx';
import Logo from './Logo.jsx';

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: 'dashboard' },
  { to: '/subjects', label: 'Subjects', icon: 'subjects' },
  { to: '/tasks', label: 'Tasks', icon: 'tasks' },
  { to: '/notes', label: 'Notes', icon: 'notes' },
  { to: '/classroom', label: 'Classroom', icon: 'classroom' },
  { to: '/performance', label: 'Performance', icon: 'performance' },
  { to: '/messages', label: 'Messages', icon: 'messages' },
  { to: '/plan', label: 'My Plan', icon: 'plan' },
  { to: '/profile', label: 'Profile', icon: 'profile' },
  { to: '/settings', label: 'Settings', icon: 'settings' },
];

export default function Sidebar({ unread, open, onClose, onLogout, isAdmin }) {
  const allLinks = isAdmin ? [...links, { to: '/admin', label: 'Admin', icon: 'shield' }] : links;
  return (
    <aside className={'sidebar' + (open ? ' open' : '')}>
      <div className="sidebar-top">
        <Logo dark />
        <button className="icon-btn sidebar-close" onClick={onClose} aria-label="Close menu">
          <Icon name="x" />
        </button>
      </div>

      <nav className="nav">
        {allLinks.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            onClick={onClose}
            className={({ isActive }) => 'nav-item' + (isActive ? ' active' : '')}
          >
            <Icon name={link.icon} />
            <span>{link.label}</span>
            {link.to === '/messages' && unread > 0 && <span className="nav-count">{unread}</span>}
          </NavLink>
        ))}
      </nav>

      <button className="nav-item logout" onClick={onLogout}>
        <Icon name="logout" />
        <span>Logout</span>
      </button>
    </aside>
  );
}
