import type { ReactNode } from 'react';

export interface BottomNavItem {
  key: string;
  label: string;
  icon: ReactNode;
  href: string;
}

export interface MobileBottomNavProps {
  items: BottomNavItem[];
  activeKey: string;
  onChange: (key: string) => void;
  alertCount?: number;
  className?: string;
}

export function MobileBottomNav({
  items,
  activeKey,
  onChange,
  alertCount,
  className = '',
}: MobileBottomNavProps) {
  return (
    <nav
      role="navigation"
      aria-label="Main navigation"
      className={`fixed bottom-0 left-0 right-0 z-[80] flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-bg-base/90 backdrop-blur-md shadow-lg px-3 py-3 sm:px-6 sm:py-2.5 ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        const icon = (
          <span className={`shrink-0 flex h-6 w-6 items-center justify-center ${isActive ? 'text-accent-primary' : 'text-text-secondary'}`}>
            {item.icon}
          </span>
        );

        const hasAlert = alertCount !== undefined && alertCount > 0 && item.key === 'Account';

        return (
          <a
            key={item.key}
            href={item.href}
            onClick={() => onChange(item.key)}
            aria-current={isActive ? 'page' : undefined}
            className={`flex flex-col items-center justify-center gap-0.5 px-2 py-1.5 rounded-xl text-[10px] font-medium leading-none transition-colors ${
              isActive
                ? 'bg-white/[0.04] text-text-primary'
                : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.02]'
            }`}
          >
            {icon}
            <span className="whitespace-nowrap">{item.label}</span>
            {hasAlert && (
              <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full border border-bg-base bg-accent-down text-[9px] font-bold text-ink">
                {alertCount}
              </span>
            )}
          </a>
        );
      })}
    </nav>
  );
}

export default MobileBottomNav;
