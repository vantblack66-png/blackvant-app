/**
 * Hook Real Trading — status rasmi Fasa 13, sambungan exchange, posisi spot
 * terbuka, dan posisi preview (apabila backend trading belum dikonfigurasi).
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../store/useAuthStore';
import {
  closePosition,
  connectExchange,
  disconnectExchange,
  fetchAutoTradeStatus,
  fetchOpenPositions,
  getRealTradingEntitlement,
  REAL_TRADE_FEE_CREDITS,
  settleRealTrade,
  type AutoTradePosition,
  type AutoTradeStatus,
  type ClosePositionResult,
  type ExchangeConnection,
  type RealTradePosition,
  type RealTradeSettlement,
  type RealTradingErrorCode,
  type RealTradingEntitlement,
} from '../services/realTradingService';
import type { AssetSymbol } from '../types/market';
import type { BotStrategy } from './useActiveBot';

interface UseRealTradingResult {
  entitlement: RealTradingEntitlement;
  status: AutoTradeStatus | null;
  statusLoading: boolean;
  refreshing: boolean;
  refreshAll: () => Promise<void>;
  connection: ExchangeConnection | null;
  connecting: boolean;
  connect: (apiKey: string, secretKey: string) => Promise<RealTradingErrorCode | null>;
  disconnect: () => Promise<RealTradingErrorCode | null>;
  positions: AutoTradePosition[];
  positionsLoading: boolean;
  previewPosition: RealTradePosition | null;
  startPreview: (
    strategy: BotStrategy,
    asset: AssetSymbol,
    allocated: number,
    entryPrice: number,
  ) => RealTradingErrorCode | null;
  stopPreview: (exitPrice: number) => RealTradeSettlement | null;
  closeLivePosition: (
    positionId: string,
  ) => Promise<{ settlement?: ClosePositionResult; error?: RealTradingErrorCode }>;
  closing: boolean;
}

export function useRealTrading(): UseRealTradingResult {
  const authUser = useAuthStore((state) => state.user);
  const [status, setStatus] = useState<AutoTradeStatus | null>(null);
  const [statusLoading, setStatusLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [localConnection, setLocalConnection] = useState<ExchangeConnection | null>(null);
  const [connecting, setConnecting] = useState(false);
  const [closing, setClosing] = useState(false);
  const [positions, setPositions] = useState<AutoTradePosition[]>([]);
  const [positionsLoading, setPositionsLoading] = useState(false);
  const [previewPosition, setPreviewPosition] = useState<RealTradePosition | null>(null);

  const refreshAll = useCallback(async () => {
    if (!supabase) return;
    setRefreshing(true);
    setStatusLoading(true);
    setPositionsLoading(true);
    try {
      const [nextStatus, nextPositions] = await Promise.all([
        fetchAutoTradeStatus(),
        fetchOpenPositions(),
      ]);
      setStatus(nextStatus);
      setPositions(nextPositions);
    } finally {
      setRefreshing(false);
      setStatusLoading(false);
      setPositionsLoading(false);
    }
  }, []);

  // Muat status setiap kali pengguna berubah (login/logout).
  useEffect(() => {
    if (!authUser) {
      setStatus(null);
      setPositions([]);
      return;
    }
    void refreshAll();
  }, [authUser, refreshAll]);

  // Selepas kembali dari checkout, webhook mungkin sudah aktifkan langganan.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const premium = new URLSearchParams(window.location.search).get('premium');
    if (premium === 'success') void refreshAll();
  }, [refreshAll]);

  const metadataEntitlement = useMemo(() => getRealTradingEntitlement(authUser), [authUser]);

  const entitlement = useMemo<RealTradingEntitlement>(() => {
    if (status) {
      const until = status.subscriptionExpiresAt;
      const untilMs = until ? Date.parse(until) : Number.NaN;
      // `hasAccess` ialah sumber utama; semak expiry sebagai fallback supaya
      // pelanggan yang flag profilnya belum dikemas kini tidak terperangkap
      // di sebalik paywall.
      const active = status.hasAccess || (Number.isFinite(untilMs) && untilMs > Date.now());
      return {
        active,
        until,
        preview: metadataEntitlement.preview,
      };
    }
    return metadataEntitlement;
  }, [status, metadataEntitlement]);

  const remoteConnection = useMemo<ExchangeConnection | null>(() => {
    if (!status?.keyConnected) return null;
    return {
      exchange: 'binance',
      apiKeyMasked: status.keyHint ? `••••${status.keyHint}` : '••••',
      connectedAt: '',
      mode: 'live',
    };
  }, [status]);

  const connection = remoteConnection ?? localConnection;

  const connect = useCallback(
    async (apiKey: string, secretKey: string): Promise<RealTradingErrorCode | null> => {
      setConnecting(true);
      try {
        const result = await connectExchange(apiKey, secretKey);
        if (!result.connection) return result.error ?? 'unknown';

        setLocalConnection(result.connection);
        if (result.connection.mode === 'live') await refreshAll();
        return null;
      } finally {
        setConnecting(false);
      }
    },
    [refreshAll],
  );

  const disconnect = useCallback(async (): Promise<RealTradingErrorCode | null> => {
    const error = connection?.mode === 'live' ? await disconnectExchange() : null;
    if (error) return error;

    setLocalConnection(null);
    setPreviewPosition(null);
    await refreshAll();
    return null;
  }, [connection, refreshAll]);

  const startPreview = useCallback(
    (
      strategy: BotStrategy,
      asset: AssetSymbol,
      allocated: number,
      entryPrice: number,
    ): RealTradingErrorCode | null => {
      if (!connection) return 'not_connected';
      if (!Number.isInteger(allocated) || allocated <= 0) return 'unknown';
      if (!Number.isFinite(entryPrice) || entryPrice <= 0) return 'unknown';

      setPreviewPosition({
        strategy,
        asset,
        allocated,
        entryPrice,
        startedAt: new Date().toISOString(),
        fee: REAL_TRADE_FEE_CREDITS,
      });
      return null;
    },
    [connection],
  );

  const stopPreview = useCallback(
    (exitPrice: number): RealTradeSettlement | null => {
      if (!previewPosition) return null;
      const settlement = settleRealTrade(previewPosition, exitPrice);
      setPreviewPosition(null);
      return settlement;
    },
    [previewPosition],
  );

  const closeLivePosition = useCallback(
    async (
      positionId: string,
    ): Promise<{ settlement?: ClosePositionResult; error?: RealTradingErrorCode }> => {
      setClosing(true);
      try {
        const result = await closePosition(positionId);
        if (result.settlement) await refreshAll();
        return result;
      } finally {
        setClosing(false);
      }
    },
    [refreshAll],
  );

  return {
    entitlement,
    status,
    statusLoading,
    refreshing,
    refreshAll,
    connection,
    connecting,
    connect,
    disconnect,
    positions,
    positionsLoading,
    previewPosition,
    startPreview,
    stopPreview,
    closeLivePosition,
    closing,
  };
}
