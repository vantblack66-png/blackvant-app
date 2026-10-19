/**
 * Hook untuk menyambung data real-time Binance.
 *
 * Dua sambungan WebSocket:
 *  - Spot   : wss://stream.binance.com  (PAXG, BTC, ETH, SOL, …)
 *  - Futures: wss://fstream.binance.com (XPT, XPD, COPPER — TradFi)
 *
 * Kemas kini dibatch setiap 500ms untuk elak render berlebihan.
 */

import { useEffect } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import {
  binanceStreamSymbols,
  binanceSymbolFor,
  buildFuturesStreamUrl,
  buildStreamUrl,
  fetchFuturesPrices,
  fetchKlines,
  futuresStreamSymbols,
  futuresSymbolFor,
  parseKlineMessage,
} from '../services/binanceService';
import { TIMEFRAME_TO_BINANCE } from '../types/market';
import type { AssetSymbol, Candle } from '../types/market';

/** Bilangan candle sejarah yang diambil dari REST */
const HISTORY_LIMIT = 500;

/** Reconnect: base delay & had maksimum (ms) */
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 30000;

/** Selang flush kemas kini WebSocket (ms) — batch elak render berlebihan */
const FLUSH_INTERVAL_MS = 500;

export function useBinanceData(): void {
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const timeframe = useMarketStore((s) => s.timeframe);

  useEffect(() => {
    const isBinanceAsset = Boolean(
      binanceSymbolFor(activeSymbol) ?? futuresSymbolFor(activeSymbol),
    );

    // Kalau aset bukan Binance (cth XAGUSD), data datang dari hook lain.
    // WebSocket spot + futures tetap hidup untuk ticker/watchlist.
    if (!isBinanceAsset) {
      console.log(
        `[Binance] ${activeSymbol} tiada di Binance — data dari sumber lain (WS lain kekal)`,
      );
    }

    let disposed = false;

    let spotSocket: WebSocket | null = null;
    let futuresSocket: WebSocket | null = null;
    let spotReconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let futuresReconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let spotAttempt = 0;
    let futuresAttempt = 0;

    const interval = TIMEFRAME_TO_BINANCE[timeframe];
    const { setCandles, setConnectionStatus } = useMarketStore.getState();

    // 1c) Buffer kemas kini WebSocket — kumpul, hantar sekali setiap 500ms
    const pending = new Map<AssetSymbol, Candle>();
    const flushTimer = setInterval(() => {
      if (disposed || pending.size === 0) return;
      const updates = Array.from(pending.entries()).map(([symbol, candle]) => ({ symbol, candle }));
      pending.clear();
      useMarketStore.getState().appendCandles(updates);
    }, FLUSH_INTERVAL_MS);

    // 1a) REST klines untuk isi chart mula-mula
    setConnectionStatus('connecting');
    fetchKlines(activeSymbol, interval, HISTORY_LIMIT)
      .then((candles) => {
        if (disposed) return;
        if (candles.length > 0) {
          setCandles(activeSymbol, candles);
        }
      })
      .catch((err) => {
        if (disposed) return;
        console.error('[Binance] gagal ambil klines:', err);
      });

    // 1a2) Bootstrap sejarah untuk SEMUA aset Futures (watchlist/heatmap)
    for (const { asset } of futuresStreamSymbols()) {
      if (asset === activeSymbol) continue;
      fetchKlines(asset, interval, 120)
        .then((candles) => {
          if (disposed) return;
          if (candles.length > 0) setCandles(asset, candles);
        })
        .catch(() => {
          // diam — fallback bootstrap sahaja
        });
    }

    // 1a2b) Bootstrap sejarah untuk aset Spot Binance (24J heatmap tepat)
    for (const { asset } of binanceStreamSymbols()) {
      if (asset === activeSymbol) continue;
      fetchKlines(asset, interval, 120)
        .then((candles) => {
          if (disposed) return;
          if (candles.length > 0) setCandles(asset, candles);
        })
        .catch(() => {
          // diam — fallback bootstrap sahaja
        });
    }

    // 1a3) Polling harga Futures (fallback bila stream senyap / pasaran tutup)
    const pollFuturesPrices = async () => {
      try {
        const prices = await fetchFuturesPrices();
        if (disposed) return;

        const state = useMarketStore.getState();
        for (const [key, price] of Object.entries(prices)) {
          const asset = key as AssetSymbol;
          const list = state.candles[asset];
          if (!list || list.length === 0) continue;

          const last = list[list.length - 1];
          if (price === last.close) continue;

          state.appendCandle(asset, {
            ...last,
            close: price,
            high: Math.max(last.high, price),
            low: Math.min(last.low, price),
          });
        }
      } catch {
        // diam — cuba lagi pada selang berikutnya
      }
    };

    void pollFuturesPrices();
    const futuresPriceTimer = setInterval(() => {
      void pollFuturesPrices();
    }, 30_000);

    // ── Spot WebSocket ───────────────────────────────────────────────
    const scheduleSpotReconnect = () => {
      if (disposed) return;
      spotAttempt += 1;
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** spotAttempt, RECONNECT_MAX_MS);
      console.log(`[Binance] reconnect spot dalam ${delay}ms (percubaan ${spotAttempt})`);
      spotReconnectTimer = setTimeout(connectSpot, delay);
    };

    const connectSpot = () => {
      if (disposed) return;

      const url = buildStreamUrl(timeframe);
      console.log('[Binance] WebSocket connecting...', url);
      setConnectionStatus('connecting');

      spotSocket = new WebSocket(url);

      spotSocket.onopen = () => {
        if (disposed) return;
        spotAttempt = 0;
        console.log('[Binance] WebSocket connected');
        setConnectionStatus('connected');
      };

      spotSocket.onmessage = (event) => {
        if (disposed) return;
        const parsed = parseKlineMessage(event.data as string);
        if (!parsed) return;
        pending.set(parsed.symbol, parsed.candle);
      };

      spotSocket.onerror = () => {
        if (disposed) return;
        console.warn('[Binance] WebSocket error');
        setConnectionStatus('error');
      };

      spotSocket.onclose = () => {
        if (disposed) return;
        console.log('[Binance] WebSocket closed — cuba reconnect');
        setConnectionStatus('disconnected');
        scheduleSpotReconnect();
      };
    };

    // ── Futures WebSocket (TradFi: XPT, XPD, COPPER) ─────────────────
    const scheduleFuturesReconnect = () => {
      if (disposed) return;
      futuresAttempt += 1;
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** futuresAttempt, RECONNECT_MAX_MS);
      console.log(`[Binance Futures] reconnect dalam ${delay}ms (percubaan ${futuresAttempt})`);
      futuresReconnectTimer = setTimeout(connectFutures, delay);
    };

    const connectFutures = () => {
      if (disposed) return;

      const url = buildFuturesStreamUrl(timeframe);
      if (!url) return;

      console.log('[Binance Futures] WebSocket connecting...', url);
      futuresSocket = new WebSocket(url);

      futuresSocket.onopen = () => {
        if (disposed) return;
        futuresAttempt = 0;
        console.log('[Binance Futures] WebSocket connected');
      };

      futuresSocket.onmessage = (event) => {
        if (disposed) return;
        const parsed = parseKlineMessage(event.data as string);
        if (!parsed) return;
        pending.set(parsed.symbol, parsed.candle);
      };

      futuresSocket.onerror = () => {
        if (disposed) return;
        // Status utama dikawal oleh spot — futures hanya log
        console.warn('[Binance Futures] WebSocket error');
      };

      futuresSocket.onclose = () => {
        if (disposed) return;
        console.log('[Binance Futures] WebSocket closed — cuba reconnect');
        scheduleFuturesReconnect();
      };
    };

    connectSpot();
    connectFutures();

    // 3) Cleanup bila unmount / deps berubah
    return () => {
      disposed = true;
      clearInterval(flushTimer);
      clearInterval(futuresPriceTimer);
      if (spotReconnectTimer) clearTimeout(spotReconnectTimer);
      if (futuresReconnectTimer) clearTimeout(futuresReconnectTimer);
      closeSocketGracefully(spotSocket);
      closeSocketGracefully(futuresSocket);
      spotSocket = null;
      futuresSocket = null;
      useMarketStore.getState().setConnectionStatus('disconnected');
    };
  }, [activeSymbol, timeframe]);
}

/**
 * Tutup WebSocket dengan licin.
 * Kalau socket masih CONNECTING, biar handshake selesai dahulu sebelum tutup —
 * ini mengelakkan amaran "WebSocket connection failed / closed before established".
 */
function closeSocketGracefully(s: WebSocket | null): void {
  if (!s) return;

  s.onmessage = null;
  s.onclose = null;

  if (s.readyState === WebSocket.OPEN) {
    s.onopen = null;
    s.onerror = null;
    s.close();
  } else if (s.readyState === WebSocket.CONNECTING) {
    // Tutup selepas sambungan terbuka (elak amaran semasa handshake)
    s.onopen = () => {
      s.onopen = null;
      s.onerror = null;
      s.close();
    };
    s.onerror = () => {
      // gagal senyap — dibatalkan dengan sengaja
    };
  } else {
    s.onopen = null;
    s.onerror = null;
  }
}
