import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { UserMenu } from './UserMenu';
import { LanguageMenu } from './LanguageMenu';

interface AppHeaderProps {
  /** Label breadcrumb (cth: Treasury / Alpha Vault) */
  title?: string;
  /** Destinasi butang kembali (lalai: /app) */
  backTo?: string;
  backLabel?: string;
}

/**
 * Header ringkas untuk halaman bukan-trading.
 * Butang "Back to Trading" sentiasa di kiri (sebelah logo).
 */
export const AppHeader: React.FC<AppHeaderProps> = ({ title, backTo = '/app', backLabel }) => {
  const { t } = useLangStore();

  return (
    <header className="sticky top-0 z-30 h-[calc(4rem_+_env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] border-b border-white/10 bg-bg-base/90 backdrop-blur">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-3 px-5">
        <div className="flex items-center gap-3 min-w-0">
          <a
            href={backTo}
            className="group flex shrink-0 items-center gap-1.5 text-xs font-medium text-text-secondary transition-colors hover:text-accent-primary"
          >
            <ArrowLeft size={14} strokeWidth={1.5} />
            {backLabel ?? t('nav.backToTrading')}
          </a>

          <span className="h-4 w-px bg-white/10" aria-hidden="true" />

          <a href="/" className="flex shrink-0 items-center" aria-label="BlackVant">
            <img
              src="/branding/logo-header-256.webp"
              alt="BlackVant"
              className="hidden h-8 w-auto object-contain sm:block"
            />
            <img
              src="/branding/logo-mark-160.webp"
              alt="BlackVant"
              className="h-8 w-8 object-contain sm:hidden"
            />
          </a>

          {title && (
            <span className="hidden truncate text-[11px] uppercase tracking-wider text-text-tertiary sm:inline">
              / {title}
            </span>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-3">
          <LanguageMenu />
          <UserMenu />
        </div>
      </div>
    </header>
  );
};

export default AppHeader;
