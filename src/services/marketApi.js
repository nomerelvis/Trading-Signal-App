const MARKET_API_URL = import.meta.env.VITE_API_URL ?? 'http://127.0.0.1:8000';

export async function getTicker() {
  const response = await fetch(`${MARKET_API_URL}/api/ticker`);
  if (!response.ok) {
    throw new Error(`Ticker request failed: ${response.status}`);
  }
  return response.json();
}
