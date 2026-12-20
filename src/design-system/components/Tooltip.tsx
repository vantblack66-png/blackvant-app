import * as React from 'react';
import type { ReactNode } from 'react';

export interface TooltipProps {
  label: string;
  position?: 'top' | 'bottom' | 'left' | 'right';
  children: ReactNode;
  className?: string;
}

export function Tooltip({
  label,
  position = 'top',
  children,
  className = '',
}: TooltipProps) {
  const [open, setOpen] = React.useState(false);

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 -mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  return (
    <span
      className="relative inline-block"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {React.isValidElement(children)
        ? React.cloneElement(children as React.ReactElement<any>, {
            'aria-describedby': open ? 'tooltip' : undefined,
          })
        : children}
      {open && (
        <div
          id="tooltip"
          role="tooltip"
          className={`absolute z-[50] px-2 py-1 rounded-md border border-white/10 bg-bg-base shadow-lg text-[10px] leading-none text-text-primary whitespace-nowrap animate-in fade-in zoom-in duration-200 ${positionClasses[position]} ${className}`}
        >
          {label}
        </div>
      )}
    </span>
  );
}

export default Tooltip;
