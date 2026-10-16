// Stand-in data so the UI is fully demoable before the backend exists.
// Every shape here matches services/api.js exactly — delete this file
// once real endpoints are wired up.

export const MOCK_ASSETS = [
  { symbol: 'EURUSD', displayName: 'EUR / USD', category: 'forex', locked: false },
  { symbol: 'GBPUSD', displayName: 'GBP / USD', category: 'forex', locked: true },
  { symbol: 'XAUUSD', displayName: 'Gold', category: 'commodity', locked: true },
  { symbol: 'XAGUSD', displayName: 'Silver', category: 'commodity', locked: true },
  { symbol: 'US30', displayName: 'US 30', category: 'index', locked: true },
  { symbol: 'BTCUSD', displayName: 'Bitcoin', category: 'crypto', locked: true },
];

function seededRandom(seed) {
  let s = seed;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

export function generateCandles(symbol, count = 180) {
  const rand = seededRandom(symbol.length * 97 + 13);
  const base = { EURUSD: 1.085, GBPUSD: 1.27, XAUUSD: 2415, XAGUSD: 28.4 }[symbol] || 1;
  let price = base;
  const now = Math.floor(Date.now() / 1000);
  const candles = [];
  for (let i = count; i > 0; i--) {
    const drift = (rand() - 0.5) * base * 0.004;
    const open = price;
    const close = open + drift;
    const high = Math.max(open, close) + rand() * base * 0.0015;
    const low = Math.min(open, close) - rand() * base * 0.0015;
    price = close;
    candles.push({ time: now - i * 3600, open, high, low, close });
  }
  return candles;
}

export function generateSignal(symbol) {
  const rand = seededRandom(symbol.length * 31 + 7);
  const candles = generateCandles(symbol, 1);
  const base = { EURUSD: 1.085, GBPUSD: 1.27, XAUUSD: 2415, XAGUSD: 28.4 }[symbol] || 1;
  const action = rand() > 0.5 ? 'BUY' : 'SELL';
  const pip = symbol.startsWith('XAU') || symbol.startsWith('XAG') ? 0.1 : 0.0001;
  const entryPrice = base;
  const tpDistance = 40 * pip * (symbol.startsWith('XAU') ? 10 : 1);
  const slDistance = 20 * pip * (symbol.startsWith('XAU') ? 10 : 1);
  const takeProfit = action === 'BUY' ? entryPrice + tpDistance : entryPrice - tpDistance;
  const stopLoss = action === 'BUY' ? entryPrice - slDistance : entryPrice + slDistance;
  return {
    id: `${symbol}-${Math.floor(Date.now() / 1000)}`,
    symbol,
    action,
    entryPrice,
    takeProfit,
    stopLoss,
    tpPips: 40,
    slPips: 20,
    riskRewardRatio: 2,
    status: 'ACTIVE',
    executedAt: Math.floor(Date.now() / 1000) - 3600,
  };
}

export function generateStrength(symbol) {
  const rand = seededRandom(symbol.length * 53 + 11);
  const score = Math.round(rand() * 100);
  const label =
    score < 20 ? 'STRONG_SELL' : score < 45 ? 'SELL' : score < 55 ? 'NEUTRAL' : score < 80 ? 'BUY' : 'STRONG_BUY';
  return {
    symbol,
    score,
    label,
    components: {
      rsi: Math.round(30 + rand() * 40),
      macd: +(rand() * 2 - 1).toFixed(2),
      maConvergence: +(rand() * 2 - 1).toFixed(2),
    },
  };
}
