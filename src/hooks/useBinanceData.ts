/**
 * Hook untuk menyambung data real-time Binance (BTCUSD, ETHUSD).
 * Dipanggil sekali sahaja di App.tsx.
 *
 * Logik:
 * - Aset crypto (BTC/ETH): REST klines → isi chart, + WebSocket gabungan (live)
 * - Aset bukan crypto (XAU/XAG): tutup WebSocket, kekalkan data dummy
 * - Reconnect dengan exponential backoff bila sambungan putus
 */

import { useEffect } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import {
  binanceSymbolFor,
  buildStreamUrl,
  fetchKlines,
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
    const isCrypto = Boolean(binanceSymbolFor(activeSymbol));

    // 2) Aset bukan crypto (cth XAGUSD) → tutup WebSocket; hook lain uruskan datanya
    if (!isCrypto) {
      console.log(
        `[Binance] ${activeSymbol} tiada di Binance — WebSocket ditutup (data dari sumber lain)`,
      );
      return;
    }

    let disposed = false;
    let socket: WebSocket | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let attempt = 0;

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

    // 1b) WebSocket gabungan (semua simbol crypto) + 1d) reconnect backoff
    const scheduleReconnect = () => {
      if (disposed) return;
      attempt += 1;
      const delay = Math.min(RECONNECT_BASE_MS * 2 ** attempt, RECONNECT_MAX_MS);
      console.log(`[Binance] reconnect dalam ${delay}ms (percubaan ${attempt})`);
      reconnectTimer = setTimeout(connect, delay);
    };

    const connect = () => {
      if (disposed) return;

      const url = buildStreamUrl(timeframe);
      console.log('[Binance] WebSocket connecting...', url);
      setConnectionStatus('connecting');

      socket = new WebSocket(url);

      socket.onopen = () => {
        if (disposed) return;
        attempt = 0;
        console.log('[Binance] WebSocket connected');
        setConnectionStatus('connected');
      };

      // 1c) Handle mesej → simpan dalam buffer (flush berkala)
      socket.onmessage = (event) => {
        if (disposed) return;
        const parsed = parseKlineMessage(event.data as string);
        if (!parsed) return;
        pending.set(parsed.symbol, parsed.candle);
      };

      socket.onerror = () => {
        if (disposed) return;
        console.warn('[Binance] WebSocket error');
        setConnectionStatus('error');
      };

      socket.onclose = () => {
        if (disposed) return;
        console.log('[Binance] WebSocket closed — cuba reconnect');
        setConnectionStatus('disconnected');
        scheduleReconnect();
      };
    };

    connect();

    // 3) Cleanup bila unmount / deps berubah
    return () => {
      disposed = true;
      clearInterval(flushTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      closeSocketGracefully(socket);
      socket = null;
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
