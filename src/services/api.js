/** API wrappers for authentication and live market data. */

const BASE_URL = '/api';
const MARKET_API_URL = (import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000').replace(/\/+$/, '');
export const USE_MOCKS = true; // Authentication remains in demo mode; dashboard market data uses live endpoints.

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

async function marketRequest(path) {
  const response = await fetch(`${MARKET_API_URL}/api${path}`);
  if (!response.ok) {
    throw new Error(`Market data request failed: ${response.status}`);
  }
  return response.json();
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
// GET /api/assets -> { symbol, name, hasSignal }[]
export const getAssets = () => marketRequest('/assets');

// GET /api/candles/:symbol?interval=15m&limit=200 -> { candles: Candle[] }
export const getCandles = (symbol, { interval = '15m', limit = 200 } = {}) =>
  marketRequest(`/candles/${encodeURIComponent(symbol)}?interval=${encodeURIComponent(interval)}&limit=${limit}`);

// GET /api/signals/:symbol -> current model signal and levels
export const getActiveSignal = (symbol) => marketRequest(`/signals/${encodeURIComponent(symbol)}`);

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
