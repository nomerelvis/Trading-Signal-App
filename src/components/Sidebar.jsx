import React from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import './Sidebar.css';

const NAV_ITEMS = [
  { key: 'signals', label: 'Signals' },
  { key: 'watchlist', label: 'Watchlist' },
  { key: 'history', label: 'History' },
  { key: 'account', label: 'Account' },
];

export default function Sidebar({ active, onNavigate }) {
  const { user, logout } = useAuth();

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        Signal<span>Wire</span>
      </div>

      <nav className="sidebar__nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            className={`sidebar__nav-item ${active === item.key ? 'is-active' : ''}`}
            onClick={() => onNavigate(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__tier">
          <span className={`sidebar__tier-badge ${user?.tier === 'premium' ? 'is-premium' : ''}`}>
            {user?.tier === 'premium' ? 'Premium' : 'Free tier'}
          </span>
          {user?.tier !== 'premium' && <button className="sidebar__upgrade">Upgrade</button>}
        </div>
        <div className="sidebar__user">
          <div className="sidebar__avatar">{(user?.displayName || '?').charAt(0).toUpperCase()}</div>
          <div className="sidebar__user-meta">
            <div className="sidebar__user-name">{user?.displayName}</div>
            <div className="sidebar__user-email">{user?.email}</div>
          </div>
        </div>
        <button className="sidebar__logout" onClick={logout}>
          Log out
        </button>
      </div>
    </aside>
  );
}
