import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { X } from 'lucide-react';

export interface ModalProps {
  open: boolean;
  onClose: () => void;
  title?: string;
  size?: 'md' | 'lg' | 'full';
  children: ReactNode;
  className?: string;
}

export function Modal({
  open,
  onClose,
  title,
  size = 'md',
  children,
  className = '',
}: ModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const sizeClass = {
    md: 'max-w-md',
    lg: 'max-w-lg',
    full: 'md:h-[90vh] md:w-[90vw] md:max-w-6xl',
  }[size];

  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const timer = setTimeout(() => {
      containerRef.current?.focus();
    }, 50);
    return () => {
      clearTimeout(timer);
      document.body.style.overflow = '';
    };
  }, [open]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    if (open) {
      window.addEventListener('keydown', onKeyDown);
    }
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleBackdropClick = (event: React.MouseEvent) => {
    if (event.target === event.currentTarget) onClose();
  };

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-center justify-center bg-bg-base/95 backdrop-blur-md ${className}`}
      onClick={handleBackdropClick}
    >
      <div
        ref={containerRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title || 'Dialog'}
        className={`flex h-full w-full flex-col overflow-hidden border-0 bg-panel shadow-2xl md:h-[90vh] md:w-[90vw] md:max-w-6xl md:rounded-2xl md:border md:border-white/10 ${sizeClass}`}
        onClick={(event) => event.stopPropagation()}
      >
        {title && (
          <div className="flex items-center justify-between gap-3 border-b border-white/10 px-6 py-4">
            <div className="flex min-w-0 items-center gap-3">
              <h2 className="truncate font-display text-base font-semibold tracking-wide text-text-primary md:text-lg">
                {title}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl p-2.5 text-text-secondary transition-colors hover:bg-white/5 hover:text-text-primary"
              aria-label="Close"
            >
              <X size={19} strokeWidth={1.5} />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto p-6 sm:p-8">
          {children}
        </div>
      </div>
    </div>
  );
}

export default Modal;
