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

## Wiring up the backend

Everything the backend needs to implement lives in `src/services/api.js` as
commented endpoint signatures and JSDoc data shapes: auth (signup/login/logout/me),
assets, candles, active signal, signal history, and market strength. Flip
`USE_MOCKS` to `false` once those routes exist — no component code needs to
change, since components only ever call the functions in `api.js`.

The one piece intentionally left as a stub is the analytics itself (RSI/MACD/MA
convergence → the 0–100 strength score, and whatever generates BUY/SELL signals).
That's backend logic to design when you get there; the frontend just renders
whatever `GET /api/assets/:symbol/strength` and `GET /api/assets/:symbol/signal`
return, in the shapes documented in `api.js`.

## Notes

- Uses `lightweight-charts` v4 API (`chart.addCandlestickSeries`, price lines,
  `setMarkers`). If you upgrade to v5, the series-creation API changes.
- Sign-in and paywall UI are bypassed in preview mode; restore authentication and
  server-side access checks before deploying to production.
