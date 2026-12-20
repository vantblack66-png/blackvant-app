import * as React from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

export interface DropdownItem {
  label: string;
  onClick?: () => void;
  disabled?: boolean;
  href?: string;
}

export interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  className?: string;
}

export function Dropdown({
  trigger,
  items,
  className = '',
}: DropdownProps) {
  const [open, setOpen] = React.useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className={`flex items-center justify-between gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1.5 text-xs font-medium text-text-secondary transition-colors hover:border-white/25 hover:bg-white/[0.06] ${className}`}
      >
        {trigger}
        <ChevronDown size={12} strokeWidth={1.5} />
      </button>

      {open && (
        <div
          role="menu"
          className="z-[50] mt-1 w-48 rounded-xl border border-white/10 bg-panel shadow-lg py-2 animate-in fade-in slide-in-from-top-2 duration-200"
        >
          {items.map((item, i) => (
            <a
              key={i}
              role="menuitem"
              href={item.href}
              onClick={(e) => {
                if (item.disabled || !item.href) e.preventDefault();
                item.onClick?.();
                setOpen(false);
              }}
              className={`flex items-center gap-2.5 px-3.5 py-2 text-[11px] font-medium text-text-secondary whitespace-nowrap transition-colors ${
                item.disabled
                  ? 'opacity-40 cursor-not-allowed'
                  : 'hover:bg-white/[0.05] hover:text-text-primary'
              }`}
            >
              {item.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}

export default Dropdown;
