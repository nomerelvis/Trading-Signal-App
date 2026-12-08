import React from 'react';
import './SignalExecutionPanel.css';

function formatPrice(value, symbol) {
  if (!Number.isFinite(value)) return '\u2014';
  const decimals = /^(XAU|XAG|US|NAS)/.test(symbol ?? '') ? 2 : 5;
  return value.toFixed(decimals);
}

// signal: model response from GET /api/signals/:symbol
export default function SignalExecutionPanel({ signal, symbol }) {
  if (signal?.status !== 'ok') {
    const message = signal?.status === 'warmup'
      ? `Model is collecting data: ${signal.warmupDays ?? 0}/${signal.needDays ?? 0} days`
      : signal?.message || (signal ? 'No signal yet.' : `Waiting for live data for ${symbol ?? 'this asset'}.`);

    return (
      <div className="signal-panel signal-panel--empty">
        <p>{message}</p>
      </div>
    );
  }

  const direction = signal.direction;
  const isBuy = direction === 'BUY';
  const isSell = direction === 'SELL';
  const isFlat = direction === 'FLAT' || direction == null;

  return (
    <div className="signal-panel">
      <div className="signal-panel__row signal-panel__row--top">
        <span className={`signal-badge ${isBuy ? 'signal-badge--buy' : isSell ? 'signal-badge--sell' : 'signal-badge--flat'}`}>
          {isFlat ? 'No trade' : direction}
        </span>
        <span className="signal-status">As of {signal.asOf ?? '\u2014'}</span>
      </div>

      {signal.preliminary && (
        <p className="signal-panel__notice">
          Preliminary signal: using {signal.warmupDays ?? 0}/{signal.needDays ?? 0} saved days. It may be less reliable until the full history is available.
        </p>
      )}

      {!isFlat && (
        <div className="signal-panel__grid">
          <div className="signal-metric">
            <span className="signal-metric__label">Entry</span>
            <span className="signal-metric__value mono">{formatPrice(signal.levels?.entry, symbol)}</span>
          </div>
          <div className="signal-metric">
            <span className="signal-metric__label">Take Profit</span>
            <span className="signal-metric__value mono signal-metric__value--buy">
              {formatPrice(signal.levels?.target, symbol)}
            </span>
          </div>
          <div className="signal-metric">
            <span className="signal-metric__label">Stop Loss</span>
            <span className="signal-metric__value mono signal-metric__value--sell">
              {formatPrice(signal.levels?.stop, symbol)}
            </span>
          </div>
          <div className="signal-metric">
            <span className="signal-metric__label">Risk / Reward</span>
            <span className="signal-metric__value mono">1 : {signal.riskReward ?? '\u2014'}</span>
          </div>
        </div>
      )}
    </div>
  );
}
