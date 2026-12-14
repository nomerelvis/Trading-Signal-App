import React from 'react';
import './Sidebar.css';

const NAV_ITEMS = [
  { key: 'signals', label: 'Signals', icon: 'M3 17l6-6 4 4 8-9M15 6h6v6' },
  { key: 'watchlist', label: 'Watchlist', icon: 'M4 5h16M4 12h16M4 19h16' },
  { key: 'history', label: 'History', icon: 'M3 12a9 9 0 1 0 2.64-6.36L3 8m0-5v5h5m4-1v5l3 2' },
  { key: 'account', label: 'Account', icon: 'M20 21a8 8 0 0 0-16 0m8-10a4 4 0 1 0 0-8 4 4 0 0 0 0 8' },
];

export default function Sidebar({ active, onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__brand-mark" aria-hidden="true">S</span>
        <span className="sidebar__brand-name">Signal<span>Wire</span></span>
      </div>

      <nav className="sidebar__nav">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.key}
            className={`sidebar__nav-item ${active === item.key ? 'is-active' : ''}`}
            type="button"
            title={item.label}
            aria-label={item.label}
            aria-current={active === item.key ? 'page' : undefined}
            onClick={() => onNavigate(item.key)}
          >
            <svg className="sidebar__nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d={item.icon} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span className="sidebar__nav-label">{item.label}</span>
          </button>
        ))}
      </nav>

      <div className="sidebar__footer">
        <div className="sidebar__user">
          <div className="sidebar__avatar">G</div>
          <div className="sidebar__user-meta">
            <div className="sidebar__user-name">Guest</div>
            <div className="sidebar__user-email">Preview mode</div>
          </div>
        </div>
      </div>
    </aside>
  );
}
