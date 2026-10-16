/**
 * API contract for the SignalWire backend.
 *
 * Every function here is a thin fetch wrapper. Nothing computes
 * analytics on the frontend — RSI/MACD/MA-convergence, strength
 * scoring, and signal generation all live server-side. Swap the
 * mock branch (USE_MOCKS) for real calls once the backend exists;
 * the shapes below are the contract to build it against.
 *
 * Data shapes
 * -----------
 * Asset:   { symbol, displayName, category: 'forex'|'commodity'|'index'|'crypto', locked: boolean }
 * Candle:  { time: <unix seconds>, open, high, low, close }
 * Signal:  {
 *   id, symbol, action: 'BUY'|'SELL',
 *   entryPrice, takeProfit, stopLoss,
 *   tpPips, slPips, riskRewardRatio,
 *   status: 'ACTIVE'|'HIT_TP'|'HIT_SL'|'CANCELED',
 *   executedAt: <unix seconds>
 * }
 * Strength: {
 *   symbol, score: <0-100>,
 *   label: 'STRONG_SELL'|'SELL'|'NEUTRAL'|'BUY'|'STRONG_BUY',
 *   components: { rsi, macd, maConvergence }   // raw indicator inputs, for tooltips
 * }
 * User:    { id, email, displayName, tier: 'free'|'premium' }
 */

const BASE_URL = '/api';
export const USE_MOCKS = true; // flip to false once the backend is live

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.message || `Request failed: ${res.status}`);
  }
  return res.json();
}

/* ---------------------------- Auth --------------------------- */
// POST /api/auth/signup        { email, password, displayName } -> { user, token }
export const signup = (payload) => request('/auth/signup', { method: 'POST', body: JSON.stringify(payload) });

// POST /api/auth/login         { email, password } -> { user, token }
export const login = (payload) => request('/auth/login', { method: 'POST', body: JSON.stringify(payload) });

// POST /api/auth/logout        -> { success: true }
export const logout = () => request('/auth/logout', { method: 'POST' });

// GET  /api/auth/me            -> User
export const getCurrentUser = () => request('/auth/me');

/* --------------------------- Assets ---------------------------- */
// GET /api/assets              -> Asset[]
export const getAssets = () => request('/assets');

// GET /api/assets/:symbol/candles?timeframe=1h&limit=200 -> Candle[]
export const getCandles = (symbol, { timeframe = '1h', limit = 200 } = {}) =>
  request(`/assets/${symbol}/candles?timeframe=${timeframe}&limit=${limit}`);

// GET /api/assets/:symbol/signal        -> Signal | null   (current active signal)
export const getActiveSignal = (symbol) => request(`/assets/${symbol}/signal`);

// GET /api/assets/:symbol/signals/history?limit=20 -> Signal[]
export const getSignalHistory = (symbol, { limit = 20 } = {}) =>
  request(`/assets/${symbol}/signals/history?limit=${limit}`);

// GET /api/assets/:symbol/strength      -> Strength
export const getMarketStrength = (symbol) => request(`/assets/${symbol}/strength`);

/* ------------------------ Realtime (later) ---------------------
 * WS  wss://.../ws/prices/:symbol    -> streams { time, price }
 * WS  wss://.../ws/signals/:symbol   -> streams Signal on create/update
 * Left unimplemented for now; components below poll instead so the
 * UI already has somewhere to swap a socket in later.
------------------------------------------------------------------ */
