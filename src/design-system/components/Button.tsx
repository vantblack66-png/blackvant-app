import type { ReactNode } from 'react';

export interface ButtonProps {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  className?: string;
}

export function Button({
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  children,
  onClick,
  href,
  className = '',
}: ButtonProps) {
  const Base = href ? 'a' : 'button';

  const sizeClass = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
    lg: 'px-6 py-3.5 text-sm',
  }[size];

  const variantClass = {
    primary:
      'rounded-full bg-accent-primary text-ink hover:bg-accent-hover hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)] transition-all duration-300',
    secondary:
      'rounded-full border border-white/[0.14] bg-white/[0.025] text-text-primary hover:border-white/25 hover:bg-white/[0.06] transition-all duration-300',
    ghost: 'text-text-primary hover:text-text-secondary transition-colors duration-300',
    danger: 'text-accent-down hover:text-accent-down transition-colors duration-300',
  }[variant];

  const isLink = href !== undefined;

  return (
    <Base
      {...(isLink ? { href } : { type: 'button' })}
      onClick={onClick}
      disabled={disabled || loading}
      aria-disabled={disabled || loading || undefined}
      className={`inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap rounded-md ${sizeClass} ${variantClass} ${disabled ? 'opacity-50 cursor-not-allowed' : ''} ${className}`}
    >
      {loading && (
        <svg
          className="animate-spin h-4 w-4 shrink-0 text-ink"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
        >
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path
            className="opacity-75"
            fill="currentColor"
            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
          />
        </svg>
      )}
      {children}
    </Base>
  );
}

export default Button;
