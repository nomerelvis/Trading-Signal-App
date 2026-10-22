import React, { useEffect, useRef } from 'react';
import { createChart, CrosshairMode } from 'lightweight-charts';
import './ChartArea.css';

// candles: Candle[] from GET /api/candles/:symbol
// signal: model response from GET /api/signals/:symbol (may be null)
export default function ChartArea({ candles, signal, symbol }) {
  const containerRef = useRef(null);
  const chartRef = useRef(null);
  const seriesRef = useRef(null);
  const symbolRef = useRef(null);
  const lastBarTimeRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return undefined;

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

    return () => {
      chart.remove();
      chartRef.current = null;
      seriesRef.current = null;
    };
  }, []);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series || !symbol) return;

    if (symbolRef.current !== symbol) {
      symbolRef.current = symbol;
      lastBarTimeRef.current = null;
      series.setData(candles ?? []);
      if (candles?.length) {
        lastBarTimeRef.current = candles[candles.length - 1].time;
        chartRef.current?.timeScale().fitContent();
      }
      return;
    }

    if (!candles?.length || lastBarTimeRef.current === null) return;

    const currentBar = candles.find((candle) => candle.time === lastBarTimeRef.current);
    if (currentBar) series.update(currentBar);

    for (const candle of candles) {
      if (candle.time > lastBarTimeRef.current) {
        series.update(candle);
        lastBarTimeRef.current = candle.time;
      }
    }
  }, [candles, symbol]);

  useEffect(() => {
    const series = seriesRef.current;
    if (!series) return undefined;

    const priceLines = [];
    if (signal?.status === 'ok' && ['BUY', 'SELL'].includes(signal.direction) && signal.levels) {
      const levels = [
        {
          price: signal.levels.entry,
          color: '#087bff',
          lineWidth: 2,
          lineStyle: 2,
          title: 'Entry',
        },
        {
          price: signal.levels.target,
          color: '#16a34a',
          lineWidth: 2,
          lineStyle: 0,
          title: 'Take Profit',
        },
        {
          price: signal.levels.stop,
          color: '#dc2626',
          lineWidth: 2,
          lineStyle: 0,
          title: 'Stop Loss',
        },
      ];
      for (const level of levels) {
        if (Number.isFinite(level.price)) {
          priceLines.push(series.createPriceLine(level));
        }
      }
    }

    return () => {
      priceLines.forEach((line) => series.removePriceLine(line));
    };
  }, [signal]);

  return <div className="chart-area" ref={containerRef} />;
}
