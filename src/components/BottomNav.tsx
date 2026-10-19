import React from 'react';
import { Menu, BarChart3, Activity, MessageSquare, Bell } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';

export type NavSection = 'menu' | 'chart' | 'metrics' | 'chat' | 'alerts';

interface BottomNavProps {
  active: NavSection;
  alertCount: number;
  onMenu: () => void;
  onChart: () => void;
  onMetrics: () => void;
  onChat: () => void;
  onAlerts: () => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({
  active,
  alertCount,
  onMenu,
  onChart,
  onMetrics,
  onChat,
  onAlerts,
}) => {
  const { t } = useLangStore();

  // Item nav — aktif = gold + titik penunjuk (ikut mockup)
  const itemClass = (section: NavSection) =>
    `relative flex-1 flex flex-col items-center justify-center gap-1 px-3 py-2 text-[10px] font-medium transition-colors ${
      active === section ? 'text-accent-primary' : 'text-text-secondary'
    }`;

  const dotClass = (section: NavSection) =>
    `absolute bottom-1 w-1 h-1 rounded-full bg-accent-primary transition-opacity ${
      active === section ? 'opacity-100' : 'opacity-0'
    }`;

  return (
    <nav className="fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] inset-x-4 h-16 rounded-full border border-bg-border bg-bg-panel/95 backdrop-blur flex items-stretch md:hidden z-20 overflow-hidden">
      <button onClick={onMenu} className={itemClass('menu')} aria-label={t('nav.menu')}>
        <Menu size={18} strokeWidth={1.5} />
        <span>{t('nav.menu')}</span>
        <span className={dotClass('menu')} />
      </button>

      <button onClick={onChart} className={itemClass('chart')} aria-label={t('nav.chart')}>
        <BarChart3 size={18} strokeWidth={1.5} />
        <span>{t('nav.chart')}</span>
        <span className={dotClass('chart')} />
      </button>

      <button onClick={onMetrics} className={itemClass('metrics')} aria-label={t('nav.metrics')}>
        <Activity size={18} strokeWidth={1.5} />
        <span>{t('nav.metrics')}</span>
        <span className={dotClass('metrics')} />
      </button>

      <button onClick={onChat} className={itemClass('chat')} aria-label={t('nav.chat')}>
        <MessageSquare size={18} strokeWidth={1.5} />
        <span>{t('nav.chat')}</span>
        <span className={dotClass('chat')} />
      </button>

      <button onClick={onAlerts} className={itemClass('alerts')} aria-label={t('nav.alerts')}>
        <span className="relative">
          <Bell size={18} strokeWidth={1.5} />
          {alertCount > 0 && (
            <span className="absolute -top-1 -right-1.5 flex items-center justify-center w-4 h-4 rounded-full bg-accent-primary text-bg-base text-[10px] font-bold leading-none">
              {alertCount > 99 ? '99+' : alertCount}
            </span>
          )}
        </span>
        <span>{t('nav.alerts')}</span>
        <span className={dotClass('alerts')} />
      </button>
    </nav>
  );
};
