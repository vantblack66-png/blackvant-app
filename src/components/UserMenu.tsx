import React, { useEffect, useRef, useState } from 'react';
import { Crown, Gift, LogOut, Wallet } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useLangStore } from '../store/useLangStore';
import { useAffiliate } from '../hooks/useAffiliate';
import { AffiliateModal } from './AffiliateModal';

/**
 * Avatar pengguna + dropdown (e-mel, log keluar).
 * Hanya dirender apabila pengguna log masuk.
 */
export const UserMenu: React.FC = () => {
  const { t } = useLangStore();
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const { stats } = useAffiliate(Boolean(user));
  const isFoundingAffiliate = stats?.isFoundingAffiliate ?? false;

  const [open, setOpen] = useState(false);
  const [affiliateOpen, setAffiliateOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  // Tutup dropdown bila klik luar atau tekan Escape
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };

    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const email = user.email ?? '';
  const initial = (email.charAt(0) || '?').toUpperCase();

  const handleSignOut = () => {
    setOpen(false);
    void signOut();
  };

  return (
    <div className="relative shrink-0" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={
          t('auth.signedInAs') +
          ' ' +
          email +
          (isFoundingAffiliate ? ' — ' + t('affiliate.foundingAffiliate') : '')
        }
        className="flex items-center gap-2 rounded-full border border-white/10 bg-bg-panel pl-1 pr-1 md:pr-2.5 py-1 hover:border-accent-primary/40 transition-colors"
      >
        <span
          className="flex items-center justify-center w-7 h-7 rounded-full bg-accent-primary/15 text-accent-primary text-xs font-semibold"
          aria-hidden="true"
        >
          {initial}
        </span>
        <span className="flex min-w-0 items-center gap-1.5">
          <span className="hidden md:block max-w-[120px] truncate text-xs text-text-secondary">
            {email}
          </span>

          {isFoundingAffiliate && (
            <span
              className="group/crown relative flex shrink-0 items-center justify-center"
              title={t('affiliate.foundingAffiliate')}
              aria-label={t('affiliate.foundingAffiliate')}
            >
              <Crown
                size={13}
                strokeWidth={2}
                className="text-accent-primary drop-shadow-[0_0_5px_rgba(255,184,0,0.65)]"
              />
              <span
                role="tooltip"
                className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md border border-accent-primary/30 bg-bg-base/95 px-2 py-1 text-[9px] font-medium uppercase tracking-wider text-accent-primary opacity-0 shadow-[0_8px_24px_-8px_rgba(0,0,0,0.9)] backdrop-blur transition-opacity duration-150 group-hover/crown:opacity-100"
              >
                {t('affiliate.foundingAffiliate')}
              </span>
            </span>
          )}
        </span>
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full mt-2 w-60 rounded-lg border border-white/10 bg-bg-panel p-1 z-50"
        >
          <div className="px-3 py-2 border-b border-white/5">
            <p className="text-[10px] uppercase tracking-wider text-text-tertiary">
              {t('auth.signedInAs')}
            </p>
            <p className="flex items-center gap-1.5 text-xs text-text-primary">
              <span className="truncate">{email}</span>
              {isFoundingAffiliate && (
                <Crown
                  size={12}
                  strokeWidth={2}
                  className="shrink-0 text-accent-primary drop-shadow-[0_0_5px_rgba(255,184,0,0.65)]"
                  aria-label={t('affiliate.foundingAffiliate')}
                />
              )}
            </p>
          </div>
          <a
            href="/treasury"
            role="menuitem"
            onClick={() => setOpen(false)}
            className="w-full flex items-center gap-2 px-3 py-2.5 mt-1 rounded-md text-xs text-text-secondary hover:text-accent-primary hover:bg-accent-primary/10 transition-colors"
          >
            <Wallet size={14} strokeWidth={1.5} />
            {t('treasury.title')}
          </a>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setAffiliateOpen(true);
            }}
            className="w-full flex items-center gap-2 px-3 py-2.5 mt-1 rounded-md text-xs text-text-secondary hover:text-accent-primary hover:bg-accent-primary/10 transition-colors"
          >
            <Gift size={14} strokeWidth={1.5} />
            {t('affiliate.title')}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 px-3 py-2.5 rounded-md text-xs text-text-secondary hover:text-accent-down hover:bg-accent-down/10 transition-colors"
          >
            <LogOut size={14} strokeWidth={1.5} />
            {t('auth.logout')}
          </button>
        </div>
      )}

      <AffiliateModal open={affiliateOpen} onClose={() => setAffiliateOpen(false)} />
    </div>
  );
};
