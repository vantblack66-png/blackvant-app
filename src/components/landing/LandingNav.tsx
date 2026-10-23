import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { useLangStore } from '../../store/useLangStore';

const NAV_LINKS = [
  { labelKey: 'landing.nav.platform', href: '/#platform' },
  { labelKey: 'landing.nav.traction', href: '/#traction' },
  { labelKey: 'landing.nav.technology', href: '/#technology' },
  { labelKey: 'landing.nav.affiliate', href: '/#affiliate' },
  { labelKey: 'landing.nav.investors', href: '/#investor' },
  { labelKey: 'landing.nav.blog', href: '/blog' },
  { labelKey: 'landing.nav.about', href: '/about' },
];

export function LandingNav() {
  const { t } = useLangStore();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const authenticated = useAuthStore((s) => s.status === 'authenticated');
  const currentPath =
    typeof window === 'undefined'
      ? ''
      : (window.location.pathname.replace(/\/+$/, '') || '/');

  const isActive = (href: string) =>
    href === '/blog' ? currentPath === '/blog' || currentPath.startsWith('/blog/') : currentPath === href;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <header
      className={`sticky top-0 z-50 pt-[env(safe-area-inset-top)] transition-colors duration-300 ${
        scrolled || open
          ? 'border-b border-white/[0.08] bg-[#07070A]/85 backdrop-blur-xl'
          : 'border-b border-transparent bg-transparent'
      }`}
    >
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between gap-4 px-5 sm:px-8">
        <a
          href="/"
          className="group flex shrink-0 items-center gap-2.5"
          aria-label={t('landing.nav.home')}
        >
          <img
            src="/branding/logo-mark-160.webp"
            alt=""
            width={30}
            height={30}
            decoding="async"
            className="h-[30px] w-[30px] object-contain transition-transform duration-300 group-hover:scale-105"
          />
          <span className="font-display text-[13px] leading-none tracking-[0.18em] sm:text-sm">
            <span className="text-silver-500">BLACK</span>
            <span className="text-gold-500">VANT</span>
          </span>
        </a>

        <nav className="hidden items-center gap-1 md:flex" aria-label={t('landing.nav.primary')}>
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? 'page' : undefined}
              className={`rounded-full px-3.5 py-2 text-[13px] transition-colors hover:bg-white/[0.04] hover:text-text-primary ${
                isActive(link.href) ? 'bg-white/[0.05] text-text-primary' : 'text-white/55'
              }`}
            >
              {t(link.labelKey)}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {!authenticated && (
            <a
              href="/login"
              className="hidden rounded-full px-3.5 py-2 text-[13px] text-white/60 transition-colors hover:text-text-primary sm:inline-flex"
            >
              {t('landing.nav.signIn')}
            </a>
          )}
          <a
            href={authenticated ? '/app' : '/login'}
            className="group hidden items-center gap-1.5 rounded-full bg-accent-primary px-4 py-2 text-[12px] font-semibold text-[#07070A] transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_30px_-6px_rgba(255,184,0,0.55)] sm:text-[13px] md:inline-flex"
          >
            {authenticated ? t('landing.nav.openTerminal') : t('landing.nav.launchTerminal')}
            <ArrowUpRight
              size={14}
              strokeWidth={2.2}
              className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            />
          </a>

          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            aria-expanded={open}
            aria-controls="landing-mobile-menu"
            aria-label={open ? t('landing.nav.closeMenu') : t('landing.nav.openMenu')}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-white/70 transition-colors hover:bg-white/[0.06] hover:text-text-primary md:hidden"
          >
            {open ? <X size={17} /> : <Menu size={17} />}
          </button>
        </div>
      </div>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            id="landing-mobile-menu"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
            className="overflow-hidden border-t border-white/[0.06] md:hidden"
          >
            <nav className="mx-auto flex max-w-7xl flex-col px-5 py-4" aria-label={t('landing.nav.mobile')}>
              {NAV_LINKS.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  aria-current={isActive(link.href) ? 'page' : undefined}
                  className={`flex items-center justify-between border-b border-white/[0.05] py-3.5 text-sm transition-colors last:border-b-0 hover:text-text-primary ${
                    isActive(link.href) ? 'text-accent-primary' : 'text-white/65'
                  }`}
                >
                  {t(link.labelKey)}
                  <ArrowUpRight size={14} className="text-white/25" />
                </a>
              ))}
              <a
                href={authenticated ? '/app' : '/login'}
                onClick={() => setOpen(false)}
                className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-full bg-accent-primary px-4 py-3 text-sm font-semibold text-[#07070A]"
              >
                {authenticated ? t('landing.nav.openTerminal') : t('landing.nav.launchTerminal')}
                <ArrowUpRight size={15} strokeWidth={2.2} />
              </a>
              {!authenticated && (
                <a
                  href="/login"
                  onClick={() => setOpen(false)}
                  className="mt-2 rounded-full border border-white/10 px-4 py-3 text-center text-sm font-medium text-text-primary transition-colors hover:bg-white/[0.05]"
                >
                  {t('landing.nav.signIn')}
                </a>
              )}
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
