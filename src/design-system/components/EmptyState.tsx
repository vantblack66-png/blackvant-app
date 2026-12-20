import type { ReactNode } from 'react';

export interface EmptyStateProps {
  icon: ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick: () => void };
  secondary?: { label: string; href: string };
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  secondary,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`flex flex-col items-center justify-center text-center px-6 py-12 ${className}`}
    >
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-accent-primary/25 bg-accent-primary/10 text-accent-primary">
        {icon}
      </div>
      <h3 className="mb-2 text-lg font-semibold text-text-primary">{title}</h3>
      {description && (
        <p className="mb-6 max-w-md text-sm leading-relaxed text-text-secondary">{description}</p>
      )}
      {action && (
        <button
          onClick={action.onClick}
          className="rounded-full bg-accent-primary px-5 py-2.5 text-xs font-semibold text-ink transition-opacity hover:opacity-90"
        >
          {action.label}
        </button>
      )}
      {secondary && (
        <a
          href={secondary.href}
          className="mt-3 inline-block text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors"
        >
          {secondary.label}
        </a>
      )}
    </div>
  );
}

export default EmptyState;
