import React from 'react';
import './SignalExecutionPanel.css';

const STATUS_LABEL = {
  ACTIVE: 'Active',
  HIT_TP: 'Hit TP',
  HIT_SL: 'Hit SL',
  CANCELED: 'Canceled',
};

function formatPrice(value, symbol) {
  const decimals = symbol?.startsWith('XAU') || symbol?.startsWith('XAG') ? 2 : 5;
  return value?.toFixed(decimals);
}

// signal: Signal | null — from GET /api/assets/:symbol/signal
export default function SignalExecutionPanel({ signal, symbol }) {
  if (!signal) {
    return (
      <div className="signal-panel signal-panel--empty">
        <p>No active signal for {symbol} right now. Check back once one triggers.</p>
      </div>
    );
  }

  const isBuy = signal.action === 'BUY';

  return (
    <div className="signal-panel">
      <div className="signal-panel__row signal-panel__row--top">
        <span className={`signal-badge ${isBuy ? 'signal-badge--buy' : 'signal-badge--sell'}`}>
          {signal.action}
        </span>
        <span className={`signal-status signal-status--${signal.status.toLowerCase()}`}>
          {STATUS_LABEL[signal.status]}
        </span>
      </div>

      <div className="signal-panel__grid">
        <div className="signal-metric">
          <span className="signal-metric__label">Entry</span>
          <span className="signal-metric__value mono">{formatPrice(signal.entryPrice, symbol)}</span>
        </div>
        <div className="signal-metric">
          <span className="signal-metric__label">Take Profit</span>
          <span className="signal-metric__value mono signal-metric__value--buy">
            {formatPrice(signal.takeProfit, symbol)} <small>(+{signal.tpPips} pips)</small>
          </span>
        </div>
        <div className="signal-metric">
          <span className="signal-metric__label">Stop Loss</span>
          <span className="signal-metric__value mono signal-metric__value--sell">
            {formatPrice(signal.stopLoss, symbol)} <small>(-{signal.slPips} pips)</small>
          </span>
        </div>
        <div className="signal-metric">
          <span className="signal-metric__label">Risk / Reward</span>
          <span className="signal-metric__value mono">1 : {signal.riskRewardRatio}</span>
        </div>
      </div>
    </div>
  );
}
