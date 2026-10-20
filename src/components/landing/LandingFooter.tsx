import { ArrowUpRight, Mail } from 'lucide-react';

const YEAR = new Date().getFullYear();

const PRODUCT_LINKS = [
  { label: 'Platform', href: '/#platform' },
  { label: 'Traction', href: '/#traction' },
  { label: 'Technology', href: '/#technology' },
  { label: 'Investors', href: '/#investor' },
];

const COMPANY_LINKS = [
  { label: 'About us', href: '/about' },
  { label: 'Request a demo', href: 'mailto:support@blackvant.space?subject=BlackVant%20demo%20request' },
  { label: 'Investor relations', href: 'mailto:support@blackvant.space?subject=BlackVant%20investor%20enquiry' },
  { label: 'Open terminal', href: '/app' },
];

export function LandingFooter() {
  return (
    <footer className="relative overflow-hidden border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute bottom-[-30%] left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.055),transparent_70%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-5 pt-16 sm:px-8 sm:pt-20">
        <div className="grid gap-10 md:grid-cols-[1.5fr_1fr_1fr] lg:gap-16">
          <div>
            <a href="/" className="inline-flex items-center gap-2.5" aria-label="BlackVant home">
              <img
                src="/branding/logo-mark-160.webp"
                alt=""
                width={30}
                height={30}
                decoding="async"
                className="h-[30px] w-[30px] object-contain"
              />
              <span className="font-display text-[13px] leading-none tracking-[0.18em]">
                <span className="text-silver-500">BLACK</span>
                <span className="text-gold-500">VANT</span>
              </span>
            </a>

            <p className="mt-5 max-w-sm text-[13px] leading-relaxed text-white/50">
              Institutional-grade AI for real-time market intelligence, predictive
              analytics and automated execution.
            </p>

            <a
              href="mailto:support@blackvant.space"
              className="mt-5 inline-flex items-center gap-2 text-[12px] text-white/55 transition-colors hover:text-accent-primary"
            >
              <Mail size={13} strokeWidth={1.7} />
              support@blackvant.space
            </a>

            <div className="mt-6 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5">
              <span className="relative flex h-1.5 w-1.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-accent-primary opacity-50" />
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent-primary" />
              </span>
              <span className="text-[9px] uppercase tracking-[0.16em] text-white/45">
                Private beta · Accepting strategic partners
              </span>
            </div>
          </div>

          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/40">
              Platform
            </p>
            <ul className="mt-4 space-y-2.5">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="text-[12px] text-white/55 transition-colors hover:text-text-primary"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-white/40">
              Company
            </p>
            <ul className="mt-4 space-y-2.5">
              {COMPANY_LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    className="inline-flex items-center gap-1 text-[12px] text-white/55 transition-colors hover:text-text-primary"
                  >
                    {link.label}
                    <ArrowUpRight size={11} className="text-white/20" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div id="disclaimer" className="mt-12 scroll-mt-24 border-t border-white/[0.06] pt-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
            <p className="max-w-3xl text-[10px] leading-relaxed text-white/40">
              Risk disclosure: BlackVant provides market intelligence software, not
              investment advice. Trading digital assets, commodities and derivatives
              involves substantial risk of loss. Performance metrics shown are
              illustrative, based on backtests, and are not a guarantee of future
              results. Nothing on this page constitutes an offer to sell or a
              solicitation to buy securities.
            </p>
            <a
              href="#top"
              className="inline-flex shrink-0 items-center gap-1.5 text-[10px] uppercase tracking-[0.14em] text-white/40 transition-colors hover:text-accent-primary"
            >
              Back to top
              <ArrowUpRight size={12} />
            </a>
          </div>

          <div className="mt-6 flex flex-col gap-3 border-t border-white/[0.05] pt-5 text-[10px] text-white/35 sm:flex-row sm:items-center sm:justify-between">
            <p>© {YEAR} BlackVant. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href="/privacy" className="transition-colors hover:text-white/60">
                Privacy
              </a>
              <a href="/terms" className="transition-colors hover:text-white/60">
                Terms
              </a>
              <a href="#disclaimer" className="transition-colors hover:text-white/60">
                Risk disclosure
              </a>
            </div>
          </div>
        </div>

        {/* Wordmark gergasi — elemen jenama */}
        <div aria-hidden="true" className="pointer-events-none mt-10 select-none overflow-hidden">
          <p className="bg-gradient-to-b from-white/[0.075] to-transparent bg-clip-text text-center font-display text-[16vw] font-bold leading-[0.78] tracking-[0.06em] text-transparent lg:text-[13rem]">
            BLACKVANT
          </p>
        </div>
      </div>
    </footer>
  );
}
