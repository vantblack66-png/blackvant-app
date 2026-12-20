import type { ReactNode } from 'react';

export interface CardProps {
  variant?: 'default' | 'elevated' | 'accent';
  padding?: 'none' | 'sm' | 'md' | 'lg';
  hoverable?: boolean;
  children: ReactNode;
  className?: string;
}

export function Card({
  variant = 'default',
  padding = 'md',
  hoverable = false,
  children,
  className = '',
}: CardProps) {
  const paddingClass = {
    none: '',
    sm: 'p-4',
    md: 'p-5',
    lg: 'p-6',
  }[padding];

  const variantClass = {
    default: 'border border-white/[0.08] bg-white/[0.02]',
    elevated: 'border border-white/[0.08] bg-white/[0.02] shadow-sm',
    accent: 'border border-white/[0.08] bg-white/[0.02] hover:border-white/[0.12] transition-colors duration-300',
  }[variant];

  const hoverClass = hoverable ? 'hover:border-white/[0.12] transition-colors duration-300' : '';

  return (
    <div
      className={`overflow-hidden rounded-xl ${variantClass} ${paddingClass} ${hoverClass} ${className}`}
    >
      {children}
    </div>
  );
}

export default Card;
