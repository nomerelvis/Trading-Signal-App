import React from 'react';
import './MarketStrengthGauge.css';

// signal: model response from GET /api/signals/:symbol
export default function MarketStrengthGauge({ signal }) {
  const isReady = signal?.status === 'ok';
  const score = isReady && Number.isFinite(signal.strength)
    ? Math.max(0, Math.min(100, signal.strength))
    : 50;
  const label = isReady
    ? signal.gaugeLabel ?? 'Neutral'
    : signal?.status === 'warmup'
      ? `Warming up: ${signal.warmupDays ?? 0}/${signal.needDays ?? 0} days`
      : 'No signal yet';
  const labelClass = isReady
    ? ` gauge__label--${label.toLowerCase().replace(/\s+/g, '-')}`
    : ' gauge__label--muted';
  // Map 0-100 onto a 180deg arc: -90deg (far left / sell) to +90deg (far right / buy).
  const angle = -90 + (score / 100) * 180;
  const needleRad = (angle * Math.PI) / 180;
  const cx = 100;
  const cy = 100;
  const r = 78;
  const needleX = cx + r * Math.sin(needleRad);
  const needleY = cy - r * Math.cos(needleRad);

  return (
    <div className={`gauge${isReady ? '' : ' gauge--dimmed'}`}>
      <h3 className="gauge__title">Market Strength</h3>
      <svg viewBox="0 0 200 120" className="gauge__svg">
        <defs>
          <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="var(--gauge-red)" />
            <stop offset="50%" stopColor="var(--gauge-blue)" />
            <stop offset="100%" stopColor="var(--gauge-green)" />
          </linearGradient>
        </defs>
        <path d="M 22 100 A 78 78 0 0 1 178 100" stroke="url(#gaugeGradient)" strokeWidth="14" fill="none" strokeLinecap="round" />
        <line x1={cx} y1={cy} x2={needleX} y2={needleY} stroke="#e7ebf3" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx={cx} cy={cy} r="4.5" fill="#e7ebf3" />
      </svg>

      <div className="gauge__score mono">{score}</div>
      <div className={`gauge__label${labelClass}`}>{label}</div>

      <div className="gauge__legend">
        <span>Strong Sell</span>
        <span>Neutral</span>
        <span>Strong Buy</span>
      </div>
    </div>
  );
}
