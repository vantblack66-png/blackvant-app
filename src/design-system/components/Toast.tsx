
export interface ToastProps {
  type: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
  onClose?: () => void;
  className?: string;
}

const TYPE_CONFIG = {
  success: { color: '#0ECB81', icon: '✓' },
  error: { color: '#F6465D', icon: '✕' },
  info: { color: '#FFB800', icon: 'ℹ' },
  warning: { color: '#F6465D', icon: '⚠' },
} as const;

export function Toast({
  type,
  title,
  message,
  onClose,
  className = '',
}: ToastProps) {
  const config = TYPE_CONFIG[type];

  return (
    <div
      role="alert"
      aria-live="polite"
      className={`flex items-start gap-3 rounded-lg border border-white/10 bg-panel shadow-lg px-4 py-3 ${className}`}
    >
      <div className={`shrink-0 flex h-6 w-6 items-center justify-center rounded-full border border-[${config.color}] bg-[${config.color}]/[0.12] text-[${config.color}] text-[10px] font-bold`}>
        {config.icon}
      </div>
      <div className="flex-1">
        <h4 className="text-sm font-semibold text-text-primary">{title}</h4>
        {message && <p className="mt-0.5 text-[11px] leading-relaxed text-text-secondary">{message}</p>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 rounded p-1 text-text-tertiary transition-colors hover:text-text-primary hover:bg-white/5"
          aria-label="Dismiss"
        >
          ✕
        </button>
      )}
    </div>
  );
}

export default Toast;
