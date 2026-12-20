
export interface ErrorStateProps {
  title: string;
  description?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorState({
  title,
  description,
  onRetry,
  onDismiss,
  className = '',
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={`rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-6 sm:p-8 ${className}`}
    >
      <div className="flex flex-col items-center justify-center text-center sm:flex-row sm:items-start sm:text-left">
        <div className="mb-4 sm:mb-0 sm:mr-4 shrink-0">
          <span className="text-accent-down" aria-hidden="true">⚠</span>
        </div>
        <div className="flex-1">
          <h3 className="mb-2 text-lg font-semibold text-text-primary">{title}</h3>
          {description && (
            <p className="mb-6 text-sm leading-relaxed text-text-secondary">{description}</p>
          )}
        </div>
      </div>

      <div className="mt-6 sm:mt-0 sm:ml-4 flex flex-col sm:flex-row sm:items-start gap-3">
        {onRetry && (
          <button
            onClick={onRetry}
            className="rounded-full bg-accent-primary px-5 py-2.5 text-xs font-semibold text-ink transition-opacity hover:opacity-90"
          >
            Try again
          </button>
        )}
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="ml-3 sm:ml-0 inline-flex items-center gap-1 text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors"
          >
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}

export default ErrorState;
