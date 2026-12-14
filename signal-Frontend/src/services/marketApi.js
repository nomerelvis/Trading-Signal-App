const configuredApiUrl = (import.meta.env.VITE_API_URL ?? '').trim();
const isLocalApiUrl = /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:\d+)?(?:\/|$)/i.test(configuredApiUrl);
const API_BASE_URL = configuredApiUrl && !isLocalApiUrl
  ? configuredApiUrl.replace(/\/+$/, '')
  : '';

export async function getTicker() {
  const response = await fetch(`${API_BASE_URL}/api/ticker`);
  if (!response.ok) {
    throw new Error(`Ticker request failed: ${response.status}`);
  }
  return response.json();
}
