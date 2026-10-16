import React, { useEffect, useRef } from 'react';
import { createChart, CrosshairMode } from 'lightweight-charts';
import './ChartArea.css';

// candles:  Candle[]  — from GET /api/assets/:symbol/candles
// signal:   Signal    — from GET /api/assets/:symbol/signal (may be null)
export default function ChartArea({ candles, signal }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);

  // Create chart once.
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = createChart(containerRef.current, {
      layout: {
        background: { color: 'transparent' },
        textColor: '#838fa8',
        fontFamily: 'IBM Plex Mono, monospace',
        fontSize: 11,
      },
      grid: {
        vertLines: { color: '#1a2136' },
        horzLines: { color: '#1a2136' },
      },
      crosshair: { mode: CrosshairMode.Normal },
      rightPriceScale: { borderColor: '#232c42' },
      timeScale: { borderColor: '#232c42', timeVisible: true },
      autoSize: true,
    });

    const series = chart.addCandlestickSeries({
      upColor: '#16a34a',
      downColor: '#dc2626',
      borderVisible: false,
      wickUpColor: '#16a34a',
      wickDownColor: '#dc2626',
    });

    chartRef.current = chart;
    seriesRef.current = series;

    return () => chart.remove();
  }, []);

  // Update candle data.
  useEffect(() => {
    if (!seriesRef.current || !candles?.length) return;
    seriesRef.current.setData(candles);
    chartRef.current?.timeScale().fitContent();
  }, [candles]);

  // Draw signal overlays: entry (blue dashed), TP (green solid), SL (red solid),
  // plus a marker pin at the execution candle.
  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return;

    const priceLines = [];
    if (signal) {
      priceLines.push(
        series.createPriceLine({
          price: signal.entryPrice,
          color: '#087bff',
          lineWidth: 2,
          lineStyle: 2, // dashed
          title: 'Entry',
        }),
        series.createPriceLine({
          price: signal.takeProfit,
          color: '#16a34a',
          lineWidth: 2,
          lineStyle: 0, // solid
          title: `TP  +${signal.tpPips}p`,
        }),
        series.createPriceLine({
          price: signal.stopLoss,
          color: '#dc2626',
          lineWidth: 2,
          lineStyle: 0,
          title: `SL  -${signal.slPips}p`,
        })
      );

      series.setMarkers([
        {
          time: signal.executedAt,
          position: signal.action === 'BUY' ? 'belowBar' : 'aboveBar',
          color: signal.action === 'BUY' ? '#16a34a' : '#dc2626',
          shape: signal.action === 'BUY' ? 'arrowUp' : 'arrowDown',
          text: signal.action,
        },
      ]);
    }

    return () => {
      priceLines.forEach((line) => series.removePriceLine(line));
      series.setMarkers([]);
    };
  }, [signal]);

  return <div className="chart-area" ref={containerRef} />;
}
