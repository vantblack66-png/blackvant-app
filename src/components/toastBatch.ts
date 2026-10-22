import type { Alert } from '../types/radar';

/** Bilangan toast maksimum dipaparkan serentak — lebihan paling lama dibuang. */
export const MAX_VISIBLE_TOASTS = 3;

/** Tetingkap kumpulan: lebih 3 alert dalam tempoh ini → satu toast ringkasan. */
export const BATCH_WINDOW_MS = 5000;

export type ToastItem =
  | { kind: 'alert'; id: string; alert: Alert }
  | { kind: 'summary'; id: string; count: number };

/**
 * Tukar satu kumpulan alert baharu kepada item toast.
 * - 1–3 alert → satu toast setiap alert.
 * - >3 alert → SATU toast ringkasan (elak pop-up melimpah).
 */
export function buildToastItems(alerts: Alert[]): ToastItem[] {
  if (alerts.length === 0) return [];

  if (alerts.length > MAX_VISIBLE_TOASTS) {
    return [
      {
        kind: 'summary',
        id: `summary-${alerts[0].id}`,
        count: alerts.length,
      },
    ];
  }

  return alerts.map((alert) => ({
    kind: 'alert' as const,
    id: `alert-${alert.id}`,
    alert,
  }));
}

/**
 * Letak toast baharu di hadapan dan kekalkan maksimum 3.
 * Item paling lama (hujung array) dibuang dahulu — FIFO.
 */
export function prependToastItems(prev: ToastItem[], items: ToastItem[]): ToastItem[] {
  if (items.length === 0) return prev;
  return [...items, ...prev].slice(0, MAX_VISIBLE_TOASTS);
}
