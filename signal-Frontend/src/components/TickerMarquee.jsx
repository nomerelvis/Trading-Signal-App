import React, { useEffect, useState } from 'react';
import { getTicker } from '../services/marketApi.js';
import './TickerMarquee.css';

function sparklinePoints(history) {
  const values = Array.isArray(history) ? history.filter(Number.isFinite) : [];
  if (!values.length) return '';

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;

  return values
    .map((value, index) => {
      const x = values.length === 1 ? 32 : (index / (values.length - 1)) * 64;
      const y = 22 - ((value - min) / range) * 18;
      return `${x},${y}`;
    })
    .join(' ');
}

function TickerItem({ asset }) {
  const isBullish = Number(asset.changePct) >= 0;
  const decimals = Number.isInteger(asset.decimals) ? asset.decimals : 2;
  const change = Number(asset.changePct);
  const color = isBullish ? 'up' : 'down';

  return (
    <div className={`ticker__item${asset.stale ? ' ticker__item--stale' : ''}`}>
      <span className="ticker__symbol">{asset.symbol}</span>
      <span className="ticker__price mono">{Number(asset.price).toFixed(decimals)}</span>
      <span className={`ticker__change ticker__change--${color}`}>
        <span aria-hidden="true">{isBullish ? '▲' : '▼'}</span>
        {` ${Math.abs(change).toFixed(2)}%`}
      </span>
      <svg className={`ticker__sparkline ticker__sparkline--${color}`} viewBox="0 0 64 24" aria-hidden="true">
        <polyline points={sparklinePoints(asset.history)} />
      </svg>
    </div>
  );
}

function LoadingSkeleton() {
  return (
    <div className="ticker__skeleton" aria-label="Loading market data">
      {[0, 1, 2, 3].map((item) => (
        <span className="ticker__skeleton-item" key={item}>
          <i />
          <i />
          <i />
        </span>
      ))}
    </div>
  );
}

export default function TickerMarquee() {
  const [ticker, setTicker] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isTouching, setIsTouching] = useState(false);

  useEffect(() => {
    let isMounted = true;
    let isRequestPending = false;

    const refreshTicker = async () => {
      if (isRequestPending) return;
      isRequestPending = true;

      try {
        const data = await getTicker();
        if (!Array.isArray(data.assets) || data.assets.length === 0) {
          throw new Error('Ticker response contains no assets');
        }
        if (isMounted) setTicker(data);
      } catch (error) {
        console.error('Unable to refresh market ticker:', error);
      } finally {
        isRequestPending = false;
        if (isMounted) setIsLoading(false);
      }
    };

    refreshTicker();
    const intervalId = window.setInterval(refreshTicker, 60_000);

    return () => {
      isMounted = false;
      window.clearInterval(intervalId);
    };
  }, []);

  if (isLoading && !ticker) {
    return (
      <section className="ticker" aria-label="Market ticker">
        <LoadingSkeleton />
      </section>
    );
  }

  if (!ticker) {
    return (
      <section className="ticker ticker--unavailable" role="status">
        Market data unavailable
      </section>
    );
  }

  const updatedTime = ticker.updatedAt
    ? new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date(ticker.updatedAt))
    : null;

  return (
    <section
      className={`ticker${isTouching ? ' ticker--touching' : ''}`}
      aria-label="Market ticker"
      onTouchStart={() => setIsTouching(true)}
      onTouchEnd={() => setIsTouching(false)}
      onTouchCancel={() => setIsTouching(false)}
    >
      <div className="ticker__viewport">
        <div className="ticker__track">
          {[0, 1].map((copy) => (
            <div className="ticker__group" key={copy} aria-hidden={copy === 1}>
              {ticker.assets.map((asset) => (
                <TickerItem asset={asset} key={`${copy}-${asset.symbol}`} />
              ))}
            </div>
          ))}
        </div>
      </div>
      {updatedTime && <span className="ticker__updated">Updated {updatedTime}</span>}
    </section>
  );
}
