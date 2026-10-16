import React from 'react';
import './AssetSwapBar.css';

// Backend contract: GET /api/assets -> Asset[]
// { symbol, displayName, category, locked }
export default function AssetSwapBar({ assets, activeSymbol, onSelect }) {
  return (
    <div className="asset-bar scrollbar-thin">
      {assets.map((asset) => (
        <button
          key={asset.symbol}
          className={`asset-pill ${activeSymbol === asset.symbol ? 'is-active' : ''}`}
          onClick={() => onSelect(asset.symbol)}
        >
          <span className="asset-pill__symbol">{asset.symbol}</span>
          {asset.locked && <span className="asset-pill__lock" aria-label="Locked, requires premium">🔒</span>}
        </button>
      ))}
    </div>
  );
}
