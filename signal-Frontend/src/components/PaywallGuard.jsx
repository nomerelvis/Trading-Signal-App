import React from 'react';
import './PaywallGuard.css';

export default function PaywallGuard({ symbol, onUpgrade }) {
  return (
    <div className="paywall">
      <div className="paywall__icon">🔒</div>
      <h3>{symbol} is a premium asset</h3>
      <p>Upgrade to unlock live charts, entries, and strength readings for every tracked instrument.</p>
      <button onClick={onUpgrade}>Upgrade to Premium</button>
    </div>
  );
}
