import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import * as api from '../services/api.js';
import { MOCK_ASSETS, generateCandles, generateSignal, generateStrength } from '../services/mockData.js';
import Sidebar from '../components/Sidebar.jsx';
import AssetSwapBar from '../components/AssetSwapBar.jsx';
import ChartArea from '../components/ChartArea.jsx';
import SignalExecutionPanel from '../components/SignalExecutionPanel.jsx';
import MarketStrengthGauge from '../components/MarketStrengthGauge.jsx';
import PaywallGuard from '../components/PaywallGuard.jsx';
import TickerMarquee from '../components/TickerMarquee.jsx';
import './Dashboard.css';

export default function Dashboard() {
  const { user } = useAuth();
  const [navSection, setNavSection] = useState('signals');
  const [assets, setAssets] = useState([]);
  const [activeSymbol, setActiveSymbol] = useState(null);
  const [candles, setCandles] = useState([]);
  const [signal, setSignal] = useState(null);
  const [strength, setStrength] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load the asset list once.
  useEffect(() => {
    (async () => {
      const list = api.USE_MOCKS ? MOCK_ASSETS : await api.getAssets();
      setAssets(list);
      setActiveSymbol(list[0]?.symbol ?? null);
    })();
  }, []);

  // Load chart/signal/strength data whenever the selected asset changes.
  useEffect(() => {
    if (!activeSymbol) return;
    const asset = assets.find((a) => a.symbol === activeSymbol);
    if (asset?.locked && user?.tier !== 'premium') {
      setLoading(false);
      return;
    }

    setLoading(true);
    (async () => {
      if (api.USE_MOCKS) {
        setCandles(generateCandles(activeSymbol));
        setSignal(generateSignal(activeSymbol));
        setStrength(generateStrength(activeSymbol));
      } else {
        const [c, s, st] = await Promise.all([
          api.getCandles(activeSymbol),
          api.getActiveSignal(activeSymbol),
          api.getMarketStrength(activeSymbol),
        ]);
        setCandles(c);
        setSignal(s);
        setStrength(st);
      }
      setLoading(false);
    })();
  }, [activeSymbol, assets, user]);

  const activeAsset = assets.find((a) => a.symbol === activeSymbol);
  const isLocked = activeAsset?.locked && user?.tier !== 'premium';

  return (
    <div className="dashboard">
      <Sidebar active={navSection} onNavigate={setNavSection} />

      <main className="dashboard__main scrollbar-thin">
        <TickerMarquee />
        <header className="dashboard__header">
          <div>
            <h1>{activeAsset?.displayName ?? '\u2014'}</h1>
            <p className="dashboard__symbol mono">{activeSymbol}</p>
          </div>
        </header>

        <AssetSwapBar assets={assets} activeSymbol={activeSymbol} onSelect={setActiveSymbol} />

        <div className="dashboard__body">
          <div className="dashboard__primary">
            <div className="dashboard__chart-wrap">
              {isLocked && <PaywallGuard symbol={activeSymbol} onUpgrade={() => setNavSection('account')} />}
              {!loading && <ChartArea candles={candles} signal={isLocked ? null : signal} />}
            </div>
            <SignalExecutionPanel signal={isLocked ? null : signal} symbol={activeSymbol} />
          </div>

          <div className="dashboard__side">
            <MarketStrengthGauge strength={isLocked ? null : strength} />
          </div>
        </div>
      </main>
    </div>
  );
}
