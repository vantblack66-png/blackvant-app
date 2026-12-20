import type { ReactNode } from 'react';

export interface TabItem {
  key: string;
  label: string;
  icon?: ReactNode;
}

export interface TabsProps {
  items: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  className?: string;
}

export function Tabs({
  items,
  activeKey,
  onChange,
  className = '',
}: TabsProps) {
  return (
    <div
      role="tablist"
      className={`flex items-center border-b border-white/10 gap-6 px-4 ${className}`}
    >
      {items.map((item) => {
        const isActive = item.key === activeKey;
        return (
          <button
            key={item.key}
            role="tab"
            aria-selected={isActive}
            aria-controls={`tabpanel-${item.key}`}
            id={`tab-${item.key}`}
            onClick={() => onChange(item.key)}
            className={`flex h-11 items-center gap-2 border-b-2 font-medium text-xs text-text-secondary transition-colors border-transparent ${isActive ? 'border-accent-primary text-text-primary' : 'hover:text-text-primary hover:border-white/20'}`}
          >
            {item.icon && <span className="shrink-0">{item.icon}</span>}
            {item.label}
          </button>
        );
      })}
    </div>
  );
}

export function TabPanel({ key, activeKey, children }: { key: string; activeKey: string; children: ReactNode }) {
  return (
    <div
      role="tabpanel"
      aria-labelledby={`tab-${key}`}
      hidden={activeKey !== key}
      className="mt-4"
    >
      {children}
    </div>
  );
}

export default Tabs;
