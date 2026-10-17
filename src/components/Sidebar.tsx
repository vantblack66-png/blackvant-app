import React from 'react';
import { X } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useMarketStore, ALL_ASSETS } from '../store/useMarketStore';
import { WatchlistItem } from './WatchlistItem';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ open, onClose }) => {
  const { t } = useLangStore();
  const activeSymbol = useMarketStore((s) => s.activeSymbol);
  const setActiveSymbol = useMarketStore((s) => s.setActiveSymbol);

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

        {/* Senarai aset */}
        <div className="flex-1 overflow-y-auto">
          {ALL_ASSETS.map((symbol) => (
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
          ))}
        </div>
      </aside>
    </>
  );
};
