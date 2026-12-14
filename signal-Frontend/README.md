# SignalWire — Frontend

React frontend for a forex/commodity signal dashboard. It opens directly in a
guest preview mode without sign-in and reads market data from the local backend.

## Run it

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build, verified working
```

## Structure

```
src/
  pages/
    Dashboard.jsx       — sidebar + asset bar + chart + panel + gauge
  components/
    Sidebar.jsx
    AssetSwapBar.jsx
    ChartArea.jsx        — lightweight-charts candlesticks + signal overlays
    SignalExecutionPanel.jsx
    MarketStrengthGauge.jsx
    PaywallGuard.jsx
  context/
    AuthContext.jsx      — retained auth flow, currently bypassed in preview mode
  services/
    api.js               — THE BACKEND CONTRACT (read this first)
    mockData.js           — fake data generator, delete once backend is live
```

## Connecting the backend

The frontend calls the FastAPI backend under `/api`. In local development,
Vite proxies those requests to `http://localhost:8000` (start the backend from
`signal-backend` with `python -m uvicorn main:app --port 8000`). In production,
set `VITE_API_URL` to the backend's public origin, for example
`https://your-backend.example.com` (no trailing slash or `/api`), in the
frontend build environment and rebuild/redeploy the frontend. If the frontend
and backend share an origin behind a reverse proxy, leave `VITE_API_URL` unset
and configure that proxy to forward `/api` to FastAPI.

For a separately hosted backend, set `CORS_ORIGINS` on the backend to the
frontend's exact public origin, for example `https://your-frontend.example.com`.
The backend must listen on `0.0.0.0` and the port assigned by the hosting
platform.

The API serves signal snapshots from `signal-backend/latest_signal*.json`;
it does not run the signal model when a request arrives. Ensure these files are
present in the deployed backend, or run `live_signal.py` there on its schedule
to generate/update them. A missing file produces a `not_ready` response.

## Notes

- Uses `lightweight-charts` v4 API (`chart.addCandlestickSeries`, price lines,
  `setMarkers`). If you upgrade to v5, the series-creation API changes.
- Sign-in and paywall UI are bypassed in preview mode; restore authentication and
  server-side access checks before deploying to production.
