/**
 * Store untuk Radar AI — simpan alert, dedupe, status pindai.
 * Hanya alert yang BELUM diakui (!acknowledged) dipersist.
 */

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Alert } from '../types/radar';

/** Tetingkap dedupe (saat): elak alert sama berulang dalam 5 minit */
const DEDUPE_WINDOW_SECONDS = 300;

/** Had maksimum alert dalam senarai */
const MAX_ALERTS = 50;

interface RadarState {
  // State
  alerts: Alert[];
  isScanning: boolean;
  lastScanAt: number | null;
  /** Pop-up Toast dimatikan; badge Radar tetap dikemas kini. */
  toastsMuted: boolean;

  // Actions
  addAlert: (alert: Alert) => void;
  acknowledge: (id: string) => void;
  markDiscussedInChat: (id: string) => void;
  setScanning: (value: boolean) => void;
  toggleScanning: () => void;
  toggleToastsMuted: () => void;
  clearAlerts: () => void;
}

export const useRadarStore = create<RadarState>()(
  persist(
    (set) => ({
      // Initial state
      alerts: [],
      isScanning: true,
      lastScanAt: null,
      toastsMuted: false,

      // Tambah alert dengan dedupe (type + symbol + timeframe dalam 5 minit)
      addAlert: (alert) => set((state) => {
        const duplicate = state.alerts.some(
          (existing) =>
            existing.type === alert.type &&
            existing.symbol === alert.symbol &&
            existing.timeframe === alert.timeframe &&
            Math.abs(alert.createdAt - existing.createdAt) < DEDUPE_WINDOW_SECONDS,
        );

        if (duplicate) {
          return state;
        }

        // Terbaru di hadapan, had MAX_ALERTS
        const next = [alert, ...state.alerts].slice(0, MAX_ALERTS);
        return { alerts: next, lastScanAt: Math.floor(Date.now() / 1000) };
      }),

      // Tanda alert telah diakui
      acknowledge: (id) => set((state) => ({
        alerts: state.alerts.map((a) =>
          a.id === id ? { ...a, acknowledged: true } : a,
        ),
      })),

      // Tanda alert telah dibincang dalam chat
      markDiscussedInChat: (id) => set((state) => ({
        alerts: state.alerts.map((a) =>
          a.id === id ? { ...a, discussedInChat: true } : a,
        ),
      })),

      setScanning: (value) => set({ isScanning: value }),

      toggleScanning: () => set((state) => ({ isScanning: !state.isScanning })),

      toggleToastsMuted: () => set((state) => ({ toastsMuted: !state.toastsMuted })),

      clearAlerts: () => set({ alerts: [] }),
    }),
    {
      name: 'radar-storage',
      // Hanya persist alert yang belum diakui + tetapan mute Toast
      partialize: (state) => ({
        alerts: state.alerts.filter((a) => !a.acknowledged),
        toastsMuted: state.toastsMuted,
      }),
    },
  ),
);
