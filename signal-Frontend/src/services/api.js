/** API wrappers for authentication and live market data. */

const configuredApiUrl = (import.meta.env.VITE_API_URL ?? '').trim();
const isLocalApiUrl = /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/i.test(configuredApiUrl);
const API_BASE_URL = configuredApiUrl && !isLocalApiUrl
  ? configuredApiUrl.replace(/\/+$/, '')
  : '';
const API_URL = `${API_BASE_URL}/api`;

async function request(path, options = {}) {
  const res = await fetch(`${API_URL}${path}`, {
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

async function authRequest(path, { token, ...options } = {}) {
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers.Authorization = `Bearer ${token}`;

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
  });
  let body;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    const error = new Error(body?.detail || `Request failed: ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return body;
}

async function marketRequest(path) {
  const response = await fetch(`${API_URL}${path}`);
  if (!response.ok) {
    throw new Error(`Market data request failed: ${response.status}`);
  }
  return response.json();
}

/* ---------------------------- Auth --------------------------- */
// POST /api/auth/signup        { email, password } -> { token, user }
export const signUp = (payload) => authRequest('/auth/signup', { method: 'POST', body: JSON.stringify(payload) });

// POST /api/auth/login         { email, password } -> { token, user }
export const signIn = (payload) => authRequest('/auth/login', { method: 'POST', body: JSON.stringify(payload) });

// POST /api/auth/logout        Authorization: Bearer <token>
export const logout = (token) => authRequest('/auth/logout', { method: 'POST', token });

// GET  /api/auth/me            Authorization: Bearer <token> -> User
export const getCurrentUser = (token) => authRequest('/auth/me', { method: 'GET', token });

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
