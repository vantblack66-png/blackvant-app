/**
 * Hook Radar AI — jalankan pindai automatik setiap 30 saat.
 * Panggil SEKALI sahaja di App.tsx.
 */

import { useCallback, useEffect } from 'react';
import { useMarketStore } from '../store/useMarketStore';
import { useRadarStore } from '../store/useRadarStore';
import { resetRadarSnapshot, scanAllSymbols } from '../services/radarService';
import type { Alert } from '../types/radar';

/** Selang pindai (ms) */
const SCAN_INTERVAL_MS = 30000;

export interface UseRadarResult {
  alerts: Alert[];
  isScanning: boolean;
  toggleScanning: () => void;
  acknowledge: (id: string) => void;
  markDiscussed: (id: string) => void;
}

export function useRadar(): UseRadarResult {
  const timeframe = useMarketStore((s) => s.timeframe);
  const alerts = useRadarStore((s) => s.alerts);
  const isScanning = useRadarStore((s) => s.isScanning);
  const toggleScanning = useRadarStore((s) => s.toggleScanning);
  const acknowledge = useRadarStore((s) => s.acknowledge);
  const markDiscussed = useRadarStore((s) => s.markDiscussedInChat);

  // Reset snapshot bila timeframe berubah (elak cross dikira silap)
  useEffect(() => {
    resetRadarSnapshot();
  }, [timeframe]);

  // Jalankan satu pusingan pindai
  const runScan = useCallback(() => {
    const found = scanAllSymbols();
    const { addAlert } = useRadarStore.getState();
    found.forEach((alert) => addAlert(alert));
    const total = useRadarStore.getState().alerts.length;
    console.log(`[Radar] Scan: ${found.length} alert (${total} total)`);
  }, []);

  // Interval pindai + pindai segera bila mount / timeframe berubah
  useEffect(() => {
    if (!isScanning) return;

    runScan();
    const timer = setInterval(runScan, SCAN_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [isScanning, runScan, timeframe]);

  return { alerts, isScanning, toggleScanning, acknowledge, markDiscussed };
}
