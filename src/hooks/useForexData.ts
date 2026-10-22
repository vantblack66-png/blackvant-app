/**
 * Hook data Forex major (8 pasangan) daripada Twelve Data.
 *
 * Binance tiada pasangan FX, jadi EURUSD/GBPUSD/USDJPY/AUDUSD/USDCAD/
 * USDCHF/NZDUSD/GBPJPY diambil melalui proxy `/api/forex/*`.
 *
 * Strategi kredit (pelan percuma 8/minit):
 *  - Candle sejarah: pasangan aktif (1 kredit) + bootstrap 7 pasangan lain
 *    sekali per timeframe/sesi supaya ticker/watchlist/heatmap tidak dummy.
 *  - Harga live: SATU permintaan berkala untuk semua 8 (8 kredit), setiap 75s.
 *  - Service menyusun permintaan secara bersiri dan tidak melebihi had kredit.
 */

import { useEffect } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import { TIMEFRAME_SECONDS } from '../services/metalService';
import { fetchForexCandles, fetchForexPrices } from '../services/twelveDataService';
import { FOREX_SYMBOLS, isForexSymbol } from '../types/market';
import type { AssetSymbol, Candle, Timeframe } from '../types/market';

/** Selang kemas kini harga (ms) — 8 kredit setiap 75s, selamat untuk pelan percuma. */
const PRICE_REFRESH_MS = 75_000;

/** Candle untuk bootstrap semua pasangan (lebih kecil = lebih murah). */
const BOOTSTRAP_OUTPUT_SIZE = 240;

/** Timeframe yang sudah di-bootstrap dalam sesi ini (elak ambil berulang). */
const bootstrappedTimeframes = new Set<Timeframe>();

/** Betulkan candle terakhir supaya sama dengan harga live. */
function patchLastCandle(symbol: AssetSymbol, price: number, timeframe: Timeframe): void {
  const step = TIMEFRAME_SECONDS[timeframe] ?? 3600;
  const bucketTime = Math.floor(Date.now() / 1000 / step) * step;
  const candles = useMarketStore.getState().candles[symbol] ?? [];
  const last = candles[candles.length - 1];
  const sameBucket = last !== undefined && last.time === bucketTime;

  const candle: Candle = {
    time: bucketTime,
    open: sameBucket ? last.open : (last?.close ?? price),
    high: Math.max(sameBucket ? last.high : price, price),
    low: Math.min(sameBucket ? last.low : price, price),
    close: price,
  };

  useMarketStore.getState().appendCandle(symbol, candle);
}

export function useForexData(): void {
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const timeframe = useMarketStore((s) => s.timeframe);

  // 1) Candle sejarah untuk pasangan Forex yang aktif (dijalankan dahulu
  //    supaya permintaan chart dihadkan sebelum bootstrap/poll).
  useEffect(() => {
    if (!isForexSymbol(activeSymbol)) return;

    let disposed = false;
    useMarketStore.getState().setConnectionStatus('connecting');

    void (async () => {
      try {
        const candles = await fetchForexCandles(activeSymbol, timeframe);
        if (disposed || candles.length === 0) return;
        useMarketStore.getState().setCandles(activeSymbol, candles);
        useMarketStore.getState().setConnectionStatus('connected');
      } catch (err) {
        if (disposed) return;
        console.warn(`[Forex] candle ${activeSymbol} tidak tersedia:`, err);
        useMarketStore.getState().setConnectionStatus('error');
      }
    })();

    return () => {
      disposed = true;
    };
  }, [activeSymbol, timeframe]);

  // 2) Bootstrap sejarah semua pasangan — sekali per timeframe/sesi.
  //    Ticker, watchlist dan heatmap memaparkan data sebenar, bukan dummy.
  useEffect(() => {
    if (bootstrappedTimeframes.has(timeframe)) return;
    bootstrappedTimeframes.add(timeframe);

    let disposed = false;

    void (async () => {
      for (const symbol of FOREX_SYMBOLS) {
        if (disposed) return;
        // Pasangan aktif dimuatkan oleh effect (1) — jangan gandakan kredit.
        if (symbol === useMarketStore.getState().activeSymbol) continue;
        try {
          const candles = await fetchForexCandles(symbol, timeframe, {
            outputSize: BOOTSTRAP_OUTPUT_SIZE,
          });
          if (disposed || candles.length === 0) continue;
          useMarketStore.getState().setCandles(symbol, candles);
        } catch (err) {
          // Senyap: pasangan ini akan dimuat semula bila dipilih.
          console.warn(`[Forex] bootstrap ${symbol} gagal:`, err);
        }
      }
    })();

    return () => {
      disposed = true;
    };
  }, [timeframe]);

  // 3) Harga live semua pasangan — satu permintaan berkala.
  //    Tiada panggilan segera: candle bootstrap sudah membawa harga terkini.
  useEffect(() => {
    let disposed = false;

    const refreshPrices = async () => {
      try {
        const prices = await fetchForexPrices();
        if (disposed) return;

        for (const [symbol, price] of Object.entries(prices)) {
          if (!isForexSymbol(symbol as AssetSymbol) || !price || price <= 0) continue;
          patchLastCandle(symbol as AssetSymbol, price, timeframe);
        }

        if (isForexSymbol(useMarketStore.getState().activeSymbol)) {
          useMarketStore.getState().setConnectionStatus('connected');
        }
      } catch (err) {
        if (disposed) return;
        // Forex tiada API key / offline — UI kekal dengan candle terakhir.
        console.warn('[Forex] harga tidak tersedia:', err);
      }
    };

    const timer = setInterval(() => void refreshPrices(), PRICE_REFRESH_MS);

    return () => {
      disposed = true;
      clearInterval(timer);
    };
  }, [timeframe]);
}
