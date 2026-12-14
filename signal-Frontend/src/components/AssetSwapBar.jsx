import React, { useLayoutEffect, useRef, useState } from 'react';
import './AssetSwapBar.css';

// Dashboard asset view model: { symbol, displayName, locked }
export default function AssetSwapBar({ assets, activeSymbol, onSelect }) {
  const barRef = useRef(null);
  const buttonRefs = useRef(new Map());
  const [indicator, setIndicator] = useState(null);

  useLayoutEffect(() => {
    const bar = barRef.current;
    const activeButton = buttonRefs.current.get(activeSymbol);
    if (!bar || !activeButton) return undefined;

    const updateIndicator = () => {
      setIndicator({
        x: activeButton.offsetLeft,
        y: activeButton.offsetTop,
        width: activeButton.offsetWidth,
        height: activeButton.offsetHeight,
      });
    };

    updateIndicator();
    const observer = new ResizeObserver(updateIndicator);
    observer.observe(bar);
    observer.observe(activeButton);
    return () => observer.disconnect();
  }, [activeSymbol, assets]);

  return (
    <div className="asset-bar scrollbar-thin" ref={barRef}>
      <span
        className="asset-bar__indicator"
        aria-hidden="true"
        style={indicator ? {
          width: indicator.width,
          height: indicator.height,
          transform: `translate3d(${indicator.x}px, ${indicator.y}px, 0)`,
        } : undefined}
      />
      {assets.map((asset) => (
        <button
          key={asset.symbol}
          ref={(element) => {
            if (element) buttonRefs.current.set(asset.symbol, element);
            else buttonRefs.current.delete(asset.symbol);
          }}
          type="button"
          className={`asset-pill ${activeSymbol === asset.symbol ? 'is-active' : ''}`}
          aria-pressed={activeSymbol === asset.symbol}
          onClick={() => onSelect(asset.symbol)}
        >
          <span className="asset-pill__symbol">{asset.symbol}</span>
          {asset.locked && <span className="asset-pill__lock" aria-label="Locked, requires premium">🔒</span>}
        </button>
      ))}
    </div>
  );
}
