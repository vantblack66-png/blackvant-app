/**
 * Hook data logam (perak / XAGUSD).
 *
 * Emas (XAUUSD) dikendalikan oleh useBinanceData melalui PAXG/USDT (sentiasa live,
 * kerana PAXG disertakan dalam stream WebSocket gabungan).
 *
 * Perak tiada di Binance → guna harga spot gold-api.com:
 *  - Siri candle "berlabuh" (sejarah sintetik berakhir pada harga spot sebenar)
 *  - Disegerakan setiap 20 saat
 *  - BERJALAN SENTIASA (bukan hanya bila perak dipilih) supaya ticker/watchlist
 *    memaparkan harga sebenar, bukan nilai dummy.
 */

import { useEffect } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import { buildAnchoredCandles, fetchMetalSpot, TIMEFRAME_SECONDS } from '../services/metalService';

/** Selang kemas kini harga spot (ms) */
const REFRESH_INTERVAL_MS = 20000;

/** Betulkan candle terakhir XAGUSD kepada harga spot terkini */
function patchLastCandle(price: number, timeframe: keyof typeof TIMEFRAME_SECONDS): void {
  const step = TIMEFRAME_SECONDS[timeframe] ?? 3600;
  const bucketTime = Math.floor(Date.now() / 1000 / step) * step;
  const candles = useMarketStore.getState().candles['XAGUSD'] ?? [];
  const last = candles[candles.length - 1];
  const sameBucket = last !== undefined && last.time === bucketTime;

  useMarketStore.getState().appendCandle('XAGUSD', {
    time: bucketTime,
    open: sameBucket ? last.open : (last?.close ?? price),
    high: Math.max(sameBucket ? last.high : price, price),
    low: Math.min(sameBucket ? last.low : price, price),
    close: price,
    volume: sameBucket ? (last.volume ?? 0) : 0,
  });
}

export function useMetalData(): void {
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const timeframe = useMarketStore((s) => s.timeframe);

  // 1) Data perak — sentiasa berjalan (ticker & watchlist sentiasa tepat)
  useEffect(() => {
    let disposed = false;

    // Muat awal: spot + siri berlabuh
    const load = async () => {
      const spot = await fetchMetalSpot('XAGUSD');
      if (disposed || !spot) return;

      useMarketStore.getState().setCandles('XAGUSD', buildAnchoredCandles(spot.price, timeframe));
      console.log(`[Metal] XAGUSD sedia @ ${spot.price} (${spot.source})`);

      if (useMarketStore.getState().activeSymbol === 'XAGUSD') {
        useMarketStore.getState().setConnectionStatus('connected');
      }
    };

    // Kemas kini berkala
    const refresh = async () => {
      const spot = await fetchMetalSpot('XAGUSD');
      if (disposed || !spot) return;
      patchLastCandle(spot.price, timeframe);
    };

    void load();
    const timer = setInterval(() => void refresh(), REFRESH_INTERVAL_MS);

    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [timeframe]);

  // 2) Status koneksi — hanya bila perak ialah aset aktif
  useEffect(() => {
    if (activeSymbol !== 'XAGUSD') return;

    const hasData = (useMarketStore.getState().candles['XAGUSD'] ?? []).length > 0;
    useMarketStore.getState().setConnectionStatus(hasData ? 'connected' : 'connecting');
  }, [activeSymbol]);
}
