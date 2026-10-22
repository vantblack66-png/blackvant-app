import React, { useEffect } from 'react';
import { Bell, X } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import type { Alert, AlertPriority } from '../types/radar';

interface ToastProps {
  alert: Alert;
  onClose: (id: string) => void;
}

/** Warna jalur kiri mengikut prioritas */
const PRIORITY_BORDER: Record<AlertPriority, string> = {
  low: 'border-l-gray-500',
  medium: 'border-l-yellow-500',
  high: 'border-l-orange-500',
  critical: 'border-l-red-500',
};

/** Tempoh papar toast (ms) — 3.5 saat supaya tidak menutup chart terlalu lama. */
const TOAST_DURATION_MS = 3500;

export const Toast: React.FC<ToastProps> = ({ alert, onClose }) => {
  const { t } = useLangStore();

  // Auto-dismiss
  useEffect(() => {
    const timer = setTimeout(() => onClose(alert.id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [alert.id, onClose]);

  return (
    <div
      className={`pointer-events-auto w-[min(20rem,calc(100vw-2rem))] rounded-lg border border-border border-l-4 ${PRIORITY_BORDER[alert.priority]} bg-panel p-4 shadow-lg animate-slide-in motion-reduce:animate-none`}
      role="alert"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {/* Simbol + timeframe + prioritas */}
          <div className="flex items-center gap-3 text-xs text-text-secondary mb-1">
            <span className="font-semibold text-white">{alert.symbol}</span>
            <span>{alert.timeframe}</span>
            <span className="px-1 rounded bg-border/60">
              {t('radar.priority.' + alert.priority)}
            </span>
          </div>

          {/* Mesej alert (interpolasi) */}
          <div className="text-sm leading-snug">
            {t('radar.alert.' + alert.type, alert.context)}
          </div>
        </div>

        <button
          onClick={() => onClose(alert.id)}
          className="shrink-0 p-1 rounded hover:bg-bg-hover transition-colors"
          aria-label="close"
        >
          <X size={14} />
        </button>
      </div>
    </div>
  );
};

interface SummaryToastProps {
  id: string;
  count: number;
  onClose: (id: string) => void;
  onView: () => void;
}

/** Satu toast ringkasan apabila Radar mengesan lebih 3 alert serentak. */
export const SummaryToast: React.FC<SummaryToastProps> = ({ id, count, onClose, onView }) => {
  const { t } = useLangStore();

  useEffect(() => {
    const timer = setTimeout(() => onClose(id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [id, onClose]);

  return (
    <div
      role="alert"
      className="pointer-events-auto relative w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-lg border border-border border-l-4 border-l-accent-ai bg-panel p-4 shadow-lg animate-slide-in motion-reduce:animate-none"
    >
      <button type="button" onClick={onView} className="block w-full pr-6 text-left">
        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-accent-primary">
          <Bell size={12} strokeWidth={2} />
          Radar
        </span>
        <span className="mt-1.5 block text-sm font-semibold leading-snug text-white">
          {t('radar.batchToast', { count })}
        </span>
      </button>

      <button
        type="button"
        onClick={() => onClose(id)}
        className="absolute right-2 top-2 rounded p-1 text-text-tertiary transition-colors hover:bg-bg-hover hover:text-text-primary"
        aria-label={t('affiliate.close')}
      >
        <X size={14} />
      </button>
    </div>
  );
};
