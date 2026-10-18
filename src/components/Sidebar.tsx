import React, { useEffect, useState } from 'react';
import { BarChart3, LayoutGrid, List, TrendingUp, Wallet, X, Zap } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore, ALL_ASSETS } from '../store/useMarketStore';
import { useCreditStore } from '../store/useCreditStore';
import { MarketHeatmap } from './MarketHeatmap';
import { WatchlistItem } from './WatchlistItem';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ open, onClose }) => {
  const { t } = useLangStore();
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const setActiveSymbol = useMarketStore((s) => s.setActiveSymbol);
  const coreBalance = useCreditStore((s) => s.coreNode);
  const refreshCredit = useCreditStore((s) => s.refresh);
  const [view, setView] = useState<'list' | 'heatmap'>('list');

  // Baki kredit: muat semula pada mount + fokus tetingkap
  useEffect(() => {
    void refreshCredit();
    const onFocus = () => {
      void refreshCredit();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshCredit]);

  return (
    <>
      {/* Overlay gelap (mobile sahaja) */}
      {open && (
        <div
          className="fixed inset-0 bg-black/60 z-30 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      {/* Drawer (mobile) / kolum (tablet & desktop) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r border-bg-border bg-bg-base flex flex-col overflow-hidden transform transition-transform duration-300 md:static md:translate-x-0 md:z-auto md:w-48 lg:w-64 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Navigasi utama dashboard */}
        <nav className="p-2 border-b border-bg-border space-y-0.5">
          <a
            href="/app"
            onClick={onClose}
            aria-current="page"
            className="flex items-center gap-2.5 rounded-md bg-white/5 px-2.5 py-2 text-sm text-text-primary"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent-primary/10 text-accent-primary">
              <BarChart3 size={15} strokeWidth={1.5} />
            </span>
            <span className="flex-1 truncate font-medium">{t('nav.trading')}</span>
            <span className="h-1.5 w-1.5 rounded-full bg-accent-primary" />
          </a>

          <a
            href="/treasury"
            onClick={onClose}
            className="flex items-center justify-between gap-2 rounded-md px-2.5 py-2 text-sm text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10 text-text-secondary">
                <Wallet size={15} strokeWidth={1.5} />
              </span>
              <span className="truncate">{t('treasury.title')}</span>
            </span>
            <span className="flex shrink-0 items-center gap-1 rounded-full border border-accent-primary/30 px-2 py-0.5 font-mono text-[11px] text-accent-primary tabular-nums">
              <Zap size={10} strokeWidth={2} />
              {coreBalance === null ? '—' : coreBalance.toLocaleString()}
            </span>
          </a>

          <a
            href="/alpha-vault"
            onClick={onClose}
            className="flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-white/10 text-text-secondary">
              <TrendingUp size={15} strokeWidth={1.5} />
            </span>
            <span className="flex-1 truncate">{t('alphaVault.title')}</span>
          </a>
        </nav>

        {/* Toggle List / Heatmap */}
        <div className="px-3 pt-3">
          <div className="grid grid-cols-2 gap-1 rounded-md border border-white/10 p-0.5">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-[11px] font-medium transition-colors ${
                view === 'list'
                  ? 'bg-accent-primary/10 text-accent-primary'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
              aria-pressed={view === 'list'}
            >
              <List size={12} strokeWidth={1.5} />
              {t('heatmap.list')}
            </button>
            <button
              type="button"
              onClick={() => setView('heatmap')}
              className={`flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-[11px] font-medium transition-colors ${
                view === 'heatmap'
                  ? 'bg-accent-primary/10 text-accent-primary'
                  : 'text-text-secondary hover:text-text-primary'
              }`}
              aria-pressed={view === 'heatmap'}
            >
              <LayoutGrid size={12} strokeWidth={1.5} />
              {t('heatmap.grid')}
            </button>
          </div>
        </div>

        {/* Kepala watchlist */}
        <div className="px-4 py-3 flex items-center justify-between border-b border-bg-border">
          <span className="text-xs uppercase tracking-wider text-text-secondary font-medium">
            {t('sidebar.watchlist')}
          </span>
          <button
            onClick={onClose}
            className="p-2 -mr-2 text-text-secondary hover:text-text-primary hover:bg-bg-hover rounded-md transition-colors md:hidden"
            aria-label="close"
          >
            <X size={14} strokeWidth={1.5} />
          </button>
        </div>

        {/* Senarai aset / heatmap */}
        <div className="flex-1 overflow-y-auto">
          {view === 'list' ? (
            ALL_ASSETS.map((symbol) => (
              <WatchlistItem
                key={symbol}
                symbol={symbol}
                name={t('assets.' + symbol)}
                active={activeSymbol === symbol}
                onClick={() => {
                  setActiveSymbol(symbol);
                  onClose(); // tutup drawer bila pilih aset (mobile)
                }}
              />
            ))
          ) : (
            <MarketHeatmap />
          )}
        </div>
      </aside>
    </>
  );
};
