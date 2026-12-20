import type { ReactNode } from 'react';

export interface BadgeProps {
  variant?: 'default' | 'success' | 'warning' | 'neutral' | 'accent';
  size?: 'sm' | 'md';
  children: ReactNode;
  className?: string;
}

export function Badge({
  variant = 'default',
  size = 'sm',
  children,
  className = '',
}: BadgeProps) {
  const sizeClass = {
    sm: 'px-2 py-0.5 text-[9px]',
    md: 'px-2.5 py-1 text-[10px]',
  }[size];

  const variantClass = {
    default: 'border border-white/[0.08] bg-white/[0.02] text-white/55',
    success: 'border border-accent-up/30 bg-accent-up/10 text-accent-up',
    warning: 'border border-accent-down/30 bg-accent-down/10 text-accent-down',
    neutral: 'border border-white/[0.08] bg-white/[0.02] text-text-tertiary',
    accent: 'border border-accent-primary/30 bg-accent-primary/[0.08] text-accent-primary',
  }[variant];

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold uppercase tracking-[0.14em] whitespace-nowrap ${sizeClass} ${variantClass} ${className}`}
    >
      {children}
    </span>
  );
}

export default Badge;
