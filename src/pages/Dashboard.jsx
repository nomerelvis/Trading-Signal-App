import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';
import * as api from '../services/api.js';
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
  const [loading, setLoading] = useState(true);
  const [dataErrors, setDataErrors] = useState({ assets: false, candles: false, signal: false });

  useEffect(() => {
    let isMounted = true;

    api.getAssets()
      .then((list) => {
        if (!Array.isArray(list) || list.length === 0) {
          throw new Error('Asset response contains no assets');
        }
        if (list.some((asset) => !asset || typeof asset.symbol !== 'string' || !asset.symbol)) {
          throw new Error('Asset response contains an invalid symbol');
        }
        const dashboardAssets = list.map((asset, index) => ({
          ...asset,
          displayName: asset.name ?? asset.symbol,
          locked: index > 0,
        }));
        if (!isMounted) return;
        setAssets(dashboardAssets);
        setActiveSymbol((current) => current ?? dashboardAssets[0]?.symbol ?? null);
        setDataErrors((current) => ({ ...current, assets: false }));
      })
      .catch((error) => {
        console.error('Unable to load market assets:', error);
        if (isMounted) setDataErrors((current) => ({ ...current, assets: true }));
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const activeAsset = assets.find((asset) => asset.symbol === activeSymbol);
  const isLocked = activeAsset?.locked && user?.tier !== 'premium';

  useEffect(() => {
    if (!activeSymbol) return undefined;
    if (isLocked) {
      setLoading(false);
      return undefined;
    }

    setLoading(true);
    let isActive = true;
    let candlesPending = false;
    let signalPending = false;

    const refreshCandles = async () => {
      if (candlesPending) return;
      candlesPending = true;
      try {
        const response = await api.getCandles(activeSymbol, { interval: '15m', limit: 200 });
        if (!Array.isArray(response.candles)) {
          throw new Error('Candle response is missing its candles array');
        }
        if (isActive) {
          setCandles(response.candles);
          setDataErrors((current) => ({ ...current, candles: false }));
        }
      } catch (error) {
        console.error(`Unable to load candles for ${activeSymbol}:`, error);
        if (isActive) setDataErrors((current) => ({ ...current, candles: true }));
      } finally {
        candlesPending = false;
        if (isActive) setLoading(false);
      }
    };

    const refreshSignal = async () => {
      if (signalPending) return;
      signalPending = true;
      try {
        const response = await api.getActiveSignal(activeSymbol);
        if (!response || typeof response !== 'object') {
          throw new Error('Signal response is invalid');
        }
        if (isActive) {
          setSignal(response);
          setDataErrors((current) => ({ ...current, signal: false }));
        }
      } catch (error) {
        console.error(`Unable to load signal for ${activeSymbol}:`, error);
        if (isActive) setDataErrors((current) => ({ ...current, signal: true }));
      } finally {
        signalPending = false;
      }
    };

    refreshCandles();
    refreshSignal();
    const candlesInterval = window.setInterval(refreshCandles, 60_000);
    const signalInterval = window.setInterval(refreshSignal, 5 * 60_000);

    return () => {
      isActive = false;
      window.clearInterval(candlesInterval);
      window.clearInterval(signalInterval);
    };
  }, [activeSymbol, isLocked]);

  const selectAsset = (symbol) => {
    if (symbol === activeSymbol) return;
    setActiveSymbol(symbol);
    setCandles([]);
    setSignal(null);
    setLoading(true);
  };

  return (
    <div className="dashboard">
      <Sidebar active={navSection} onNavigate={setNavSection} />

      <main className="dashboard__main scrollbar-thin">
        <TickerMarquee />
        {Object.values(dataErrors).some(Boolean) && (
          <div className="dashboard__live-error" role="status">
            Live data unavailable
          </div>
        )}
        <header className="dashboard__header">
          <div>
            <h1>{activeAsset?.displayName ?? '\u2014'}</h1>
            <p className="dashboard__symbol mono">{activeSymbol}</p>
          </div>
        </header>

        <AssetSwapBar assets={assets} activeSymbol={activeSymbol} onSelect={selectAsset} />

        <div className="dashboard__body">
          <div className="dashboard__primary">
            <div className="dashboard__chart-wrap">
              {isLocked && <PaywallGuard symbol={activeSymbol} onUpgrade={() => setNavSection('account')} />}
              {!loading && <ChartArea candles={candles} signal={isLocked ? null : signal} symbol={activeSymbol} />}
            </div>
            <SignalExecutionPanel signal={isLocked ? null : signal} symbol={activeSymbol} />
          </div>

          <div className="dashboard__side">
            <MarketStrengthGauge signal={isLocked ? null : signal} />
          </div>
        </div>
      </main>
    </div>
  );
}
