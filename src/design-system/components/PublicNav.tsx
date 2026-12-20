import type { ReactNode } from 'react';

export interface PublicNavItem {
  label: string;
  href: string;
  icon?: ReactNode;
}

export interface PublicNavProps {
  variant: 'product' | 'landing';
  className?: string;
}

const PRODUCT_ITEMS: PublicNavItem[] = [
  { label: 'Product', href: '#product' },
  { label: 'Research', href: '/research' },
  { label: 'Markets', href: '#markets' },
  { label: 'About', href: '/about' },
  { label: 'Partners', href: '#partners' },
];

const LANDING_ITEMS: PublicNavItem[] = [
  { label: 'Platform', href: '/platform' },
  { label: 'Markets', href: '/markets' },
  { label: 'Research', href: '/research' },
  { label: 'About', href: '/about' },
  { label: 'Partners', href: '/affiliate' },
];

export function PublicNav({ variant = 'product', className = '' }: PublicNavProps) {
  const items = variant === 'product' ? PRODUCT_ITEMS : LANDING_ITEMS;

  return (
    <nav
      role="navigation"
      aria-label="Main navigation"
      className={`sticky top-0 z-[60] flex h-16 items-center justify-between gap-4 border-b border-white/10 bg-bg-base/80 backdrop-blur-md px-4 sm:px-6 lg:px-8 ${className}`}
    >
      <div className="flex shrink-0 items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded-lg border border-white/[0.12] bg-white/[0.04] text-accent-primary font-bold text-xs tracking-tight">
          B
        </span>
        <span className="font-display text-sm font-semibold tracking-tight text-text-primary">Blackvant</span>
      </div>

      <div className="hidden sm:flex items-center gap-8">
        {items.map((item) => (
          <a
            key={item.label}
            href={item.href}
            className="text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors whitespace-nowrap"
          >
            {item.label}
          </a>
        ))}
      </div>

      <div className="flex items-center gap-3">
        <a
          href="#signin"
          className="hidden sm:flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[10px] font-medium text-text-secondary transition-colors hover:text-text-primary hover:bg-white/5"
        >
          Sign in
        </a>
        <a
          href="#launch"
          className="hidden sm:flex items-center gap-2 rounded-full bg-accent-primary px-4 py-2 text-[11px] font-semibold text-ink shadow-[0_0_38px_-8px_rgba(255,184,0,0.35)] transition-opacity hover:opacity-90"
        >
          Launch Terminal
        </a>
        <button
          type="button"
          className="sm:hidden rounded-lg p-2 text-text-secondary hover:text-text-primary transition-colors"
          aria-label="Open menu"
        >
          <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16m-7 6h7" />
          </svg>
        </button>
      </div>
    </nav>
  );
}

export default PublicNav;
