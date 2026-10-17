import React from 'react';
import { Menu, Search, RefreshCw } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore } from '../store/useMarketStore';
import { LivePrice } from './LivePrice';
import { LiveClock } from './LiveClock';
import { UserMenu } from './UserMenu';
import type { Timeframe } from '../types/market';

interface HeaderProps {
  onMenuClick: () => void;
}

/** Timeframe yang tersedia */
const TIMEFRAMES: Timeframe[] = ['1m', '5m', '15m', '1h', '4h', '1d'];

export const Header: React.FC<HeaderProps> = ({ onMenuClick }) => {
  const { t, language, toggleLanguage } = useLangStore();
  // Selector berasingan — elak re-render seluruh Header bila candle berubah
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const timeframe = useMarketStore((s) => s.timeframe);
  const setTimeframe = useMarketStore((s) => s.setTimeframe);
  const connectionStatus = useMarketStore((s) => s.connectionStatus);
  const refreshData = useMarketStore((s) => s.refreshData);
  const lastUpdated = useMarketStore((s) => s.lastUpdated);

  // Warna dot ikut status koneksi
  const dotClass: Record<typeof connectionStatus, string> = {
    connected: 'bg-up animate-pulse-soft motion-reduce:animate-none',
    connecting: 'bg-gold-500',
    disconnected: 'bg-text-tertiary',
    error: 'bg-down',
  };

  return (
    <header className="h-16 flex items-center justify-between gap-3 px-4 md:px-6 border-b border-bg-border bg-bg-base">
      {/* ══ Kiri: menu (mobile) + jenama + aset aktif ══ */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onMenuClick}
          title={t('nav.menu')}
          className="p-2 -ml-2 text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors md:hidden shrink-0"
        >
          <Menu size={16} strokeWidth={1.5} />
        </button>

        <h1 className="flex items-center gap-2 md:gap-3 shrink-0">
          {/* Ikon jenama */}
          <img
            src="/branding/logo-icon.svg"
            alt="BlackVant"
            className="h-10 w-10 object-contain"
          />

          {/* Wordmark dua warna (silver + gold) */}
          <span className="font-display text-base sm:text-xl tracking-wider leading-none whitespace-nowrap">
            <span className="text-silver-500">BLACK</span><span className="text-gold-500">VANT</span>
          </span>
        </h1>

        <span className="hidden lg:inline text-xs text-text-secondary truncate">
          {activeSymbol} · {t('timeframe.' + timeframe)}
        </span>
        <span className="hidden lg:inline">
          <LivePrice symbol={activeSymbol} />
        </span>
      </div>

      {/* ══ Tengah: timeframe (desktop) ══ */}
      <div className="hidden md:flex items-center gap-2">
        {TIMEFRAMES.map((tf) => (
          <button
            key={tf}
            onClick={() => setTimeframe(tf)}
            className={`px-3 py-1.5 text-sm font-medium rounded-md border transition-colors ${
              timeframe === tf
                ? 'border-accent-primary/50 bg-accent-primary/10 text-accent-primary'
                : 'border-transparent text-text-secondary hover:text-text-primary hover:bg-bg-hover'
            }`}
          >
            {t('timeframe.' + tf)}
          </button>
        ))}
      </div>

      {/* ══ Timeframe (mobile): dropdown ══ */}
      <select
        value={timeframe}
        onChange={(e) => setTimeframe(e.target.value as Timeframe)}
        className="md:hidden bg-bg-panel border border-bg-border rounded-md px-2 py-1.5 text-xs text-text-primary shrink-0"
      >
        {TIMEFRAMES.map((tf) => (
          <option key={tf} value={tf}>{tf}</option>
        ))}
      </select>

      {/* ══ Kanan ══ */}
      <div className="flex items-center gap-2 md:gap-3 shrink-0">
        {/* Toggle bahasa — teks sahaja */}
        <button
          onClick={toggleLanguage}
          className="text-xs text-text-secondary hover:text-text-primary uppercase font-semibold tracking-wider transition-colors"
        >
          {language}
        </button>

        {/* Ikon — desktop sahaja */}
        <button className="hidden md:block p-2 text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors">
          <Search size={16} strokeWidth={1.5} />
        </button>
        <button
          onClick={refreshData}
          title={t('header.refresh')}
          className="hidden md:block p-2 text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors"
        >
          <RefreshCw size={16} strokeWidth={1.5} />
        </button>

        {/* Status koneksi + jam — pill gelap */}
        <div className="flex items-center gap-2 bg-bg-panel border border-bg-border rounded-md px-2 py-1.5 md:px-2.5 md:py-1">
          <span className={`w-2 h-2 md:w-1.5 md:h-1.5 rounded-full ${dotClass[connectionStatus]}`} />
          <span className="hidden sm:inline text-[10px] md:text-[11px] text-text-secondary font-mono">
            {t('header.connection.' + connectionStatus)}
          </span>
          <span className="hidden lg:block">
            <LiveClock lastUpdated={lastUpdated} />
          </span>
        </div>

        {/* Avatar pengguna + log keluar */}
        <UserMenu />
      </div>
    </header>
  );
};
