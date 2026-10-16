import React, { useEffect } from 'react';
import { X } from 'lucide-react';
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

/** Tempoh papar toast (ms) */
const TOAST_DURATION_MS = 6000;

export const Toast: React.FC<ToastProps> = ({ alert, onClose }) => {
  const { t } = useLangStore();

  // Auto-dismiss
  useEffect(() => {
    const timer = setTimeout(() => onClose(alert.id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [alert.id, onClose]);

  return (
    <div
      className={`pointer-events-auto w-80 bg-panel border border-border border-l-4 ${PRIORITY_BORDER[alert.priority]} rounded-md p-4 animate-slide-in motion-reduce:animate-none`}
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
