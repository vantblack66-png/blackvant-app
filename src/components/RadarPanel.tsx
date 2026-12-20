import React from 'react';
import { Bell, BellOff, Play, Pause, RefreshCw, Check, MessageSquare } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useRadarStore } from '../store/useRadarStore';
import { scanAllSymbols } from '../services/radarService';
import type { AlertPriority } from '../types/radar';

/** Warna badge mengikut prioritas */
const PRIORITY_BADGE: Record<AlertPriority, string> = {
  low: 'bg-bg-hover text-text-primary',
  medium: 'bg-yellow-600/30 text-yellow-400',
  high: 'bg-orange-600/30 text-orange-400',
  critical: 'bg-red-600/30 text-red-400',
};

export const RadarPanel: React.FC = () => {
  const { t } = useLangStore();
  const alerts = useRadarStore((s) => s.alerts);
  const isScanning = useRadarStore((s) => s.isScanning);
  const toggleScanning = useRadarStore((s) => s.toggleScanning);
  const toastsMuted = useRadarStore((s) => s.toastsMuted);
  const toggleToastsMuted = useRadarStore((s) => s.toggleToastsMuted);
  const acknowledge = useRadarStore((s) => s.acknowledge);
  const markDiscussed = useRadarStore((s) => s.markDiscussedInChat);

  const unacknowledged = alerts.filter((a) => !a.acknowledged).length;

  // Pindai manual
  const handleScanNow = () => {
    const found = scanAllSymbols();
    const { addAlert } = useRadarStore.getState();
    found.forEach((alert) => addAlert(alert));
    const total = useRadarStore.getState().alerts.length;
    console.log(`[Radar] Scan: ${found.length} alert (${total} total)`);
  };

  const formatTimeAgo = (timestamp: number): string => {
    // eslint-disable-next-line react/purity
    const diff = Math.floor(Date.now() / 1000) - timestamp;
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)} min ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} h ago`;
    return `${Math.floor(diff / 86400)} d ago`;
  };

  return (
    <div className="h-full flex flex-col bg-panel">
      {/* Header */}
      <div className="p-4 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <img
            src="/branding/logo-mark-160.webp"
            alt=""
            aria-hidden="true"
            className="h-5 w-5 rounded-full object-contain ring-1 ring-accent-primary/25"
          />
          <span className="font-semibold text-sm">{t('radar.title')}</span>
          {unacknowledged > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-accent-ai text-ink text-[10px] font-semibold">
              {unacknowledged}
            </span>
          )}
        </div>

        <div className="flex items-center space-x-1">
          <button
            onClick={toggleToastsMuted}
            title={toastsMuted ? t('radar.unmute') : t('radar.mute')}
            aria-label={toastsMuted ? t('radar.unmute') : t('radar.mute')}
            aria-pressed={toastsMuted}
            className={`rounded p-1.5 transition-colors ${
              toastsMuted
                ? 'bg-accent-primary/15 text-accent-primary hover:bg-accent-primary/25'
                : 'hover:bg-bg-hover'
            }`}
          >
            {toastsMuted ? <BellOff size={14} /> : <Bell size={14} />}
          </button>
          <button
            onClick={handleScanNow}
            title={t('radar.scanNow')}
            className="p-1.5 rounded hover:bg-bg-hover transition-colors"
          >
            <RefreshCw size={14} />
          </button>
          <button
            onClick={toggleScanning}
            title={isScanning ? t('radar.pause') : t('radar.resume')}
            className="p-1.5 rounded hover:bg-bg-hover transition-colors"
          >
            {isScanning ? <Pause size={14} /> : <Play size={14} />}
          </button>
        </div>
      </div>

      {/* Status pindai */}
      <div className="flex items-center justify-between border-b border-border px-3 py-1 text-xs text-text-secondary">
        <span>{isScanning ? t('radar.scanning') : t('radar.paused')}</span>
        {toastsMuted && (
          <span className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wider text-accent-primary">
            <BellOff size={10} />
            {t('radar.muted')}
          </span>
        )}
      </div>

      {/* Senarai alert */}
      <div className="flex-1 overflow-y-auto">
        {alerts.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-text-tertiary text-sm px-4 text-center">
            {t('radar.empty')}
          </div>
        ) : (
          alerts.map((alert) => (
            <div key={alert.id} className="p-4 border-b border-border/50 hover:bg-border/20">
              <div className="flex items-center justify-between mb-1">
                <div className="flex items-center space-x-2">
                  <span className="font-medium text-sm">{alert.symbol}</span>
                  <span className="text-xs text-text-secondary">{alert.timeframe}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-medium ${PRIORITY_BADGE[alert.priority]}`}
                  >
                    {t('radar.priority.' + alert.priority)}
                  </span>
                </div>
                <span className="text-xs text-text-secondary">{formatTimeAgo(alert.createdAt)}</span>
              </div>

              {/* Mesej alert (interpolasi param) */}
              <div className="text-sm leading-snug mb-2">
                {t('radar.alert.' + alert.type, alert.context)}
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={() => acknowledge(alert.id)}
                  disabled={alert.acknowledged}
                  className={`flex items-center space-x-1 px-2 py-1 rounded text-xs transition-colors ${
                    alert.acknowledged
                      ? 'bg-border/40 text-text-tertiary cursor-default'
                      : 'bg-bg-hover text-text-primary hover:bg-accent-soft'
                  }`}
                >
                  <Check size={12} />
                  <span>{alert.acknowledged ? t('radar.acknowledged') : t('radar.acknowledge')}</span>
                </button>

                <button
                  onClick={() => markDiscussed(alert.id)}
                  disabled={alert.discussedInChat}
                  className={`flex items-center space-x-1 px-2 py-1 rounded text-xs transition-colors ${
                    alert.discussedInChat
                      ? 'bg-border/40 text-text-tertiary cursor-default'
                      : 'bg-bg-hover text-text-primary hover:bg-accent-soft'
                  }`}
                >
                  <MessageSquare size={12} />
                  <span>{alert.discussedInChat ? t('radar.discussed') : t('radar.discuss')}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
