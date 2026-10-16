/**
 * Tipe data untuk Radar AI — sistem pindai pasaran automatik
 * Mengesan pola teknikal dan mengeluarkan alert berprioritas
 */

import type { AssetSymbol, Timeframe } from './market';

/** Jenis pola/alert yang boleh dikesan Radar AI */
export type AlertType =
  | "rsi_overbought" | "rsi_oversold"
  | "macd_cross_up" | "macd_cross_down"
  | "golden_cross" | "death_cross"
  | "volume_spike"
  | "breakout" | "breakdown";

/** Tahap keutamaan alert */
export type AlertPriority = "low" | "medium" | "high" | "critical";

/** Satu alert yang dihasilkan oleh Radar AI */
export interface Alert {
  id: string;
  type: AlertType;
  symbol: AssetSymbol;
  timeframe: Timeframe;
  priority: AlertPriority;
  price: number;
  context: Record<string, number>;
  createdAt: number;
  acknowledged: boolean;
  discussedInChat: boolean;
}
