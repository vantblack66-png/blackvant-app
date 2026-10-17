import React, { useMemo } from 'react';
import { Activity, ArrowRight, Check, Gift, Radar, Sparkles } from 'lucide-react';
import { useLangStore } from '../store/useLangStore';
import { useAuthStore } from '../store/useAuthStore';
import { getStoredReferral } from '../lib/referral';

/** Data candle statik untuk mockup hero (bukan data live) */
const MOCK_CANDLES: ReadonlyArray<readonly [number, number, number, number]> = [
  [4112, 4126, 4104, 4120],
  [4120, 4131, 4114, 4126],
  [4126, 4130, 4112, 4115],
  [4115, 4122, 4106, 4119],
  [4119, 4135, 4116, 4131],
  [4131, 4138, 4122, 4127],
  [4127, 4133, 4118, 4121],
  [4121, 4136, 4119, 4133],
  [4133, 4148, 4128, 4145],
  [4145, 4152, 4137, 4140],
  [4140, 4147, 4133, 4144],
  [4144, 4160, 4141, 4157],
  [4157, 4164, 4148, 4152],
  [4152, 4159, 4143, 4148],
  [4148, 4166, 4146, 4162],
  [4162, 4171, 4155, 4168],
  [4168, 4176, 4160, 4164],
  [4164, 4178, 4161, 4175],
];

const MOCK_MIN = 4098;
const MOCK_MAX = 4182;
const MOCK_LAST = 4158.2;

/** Skala harga → koordinat SVG */
const toY = (value: number): number => 132 - ((value - MOCK_MIN) / (MOCK_MAX - MOCK_MIN)) * 120;

/** Mockup terminal (CSS + SVG, tiada imej luaran) */
const HeroMock: React.FC = () => (
  <div className="w-full rounded-xl border border-white/10 bg-[#0B0B0F] p-4 sm:p-5">
    {/* Bar atas */}
    <div className="flex items-center justify-between border-b border-white/5 pb-3">
      <div className="flex items-center gap-2">
        <span className="h-2 w-2 rounded-full bg-white/15" />
        <span className="h-2 w-2 rounded-full bg-white/15" />
        <span className="h-2 w-2 rounded-full bg-white/15" />
        <span className="ml-2 text-[11px] font-medium text-text-primary">XAUUSD</span>
        <span className="text-[10px] text-text-tertiary">· 1H</span>
      </div>
      <span className="flex items-center gap-1.5 text-[10px] text-up">
        <span className="h-1.5 w-1.5 rounded-full bg-up" />
        LIVE
      </span>
    </div>

    {/* Harga */}
    <div className="mt-4 flex items-baseline gap-3">
      <span className="font-mono text-2xl sm:text-3xl font-semibold text-text-primary tabular-nums">
        4,158.20
      </span>
      <span className="font-mono text-xs text-up">+1.24%</span>
    </div>
    <p className="mt-0.5 text-[11px] text-text-tertiary">Gold Spot · USD</p>

    {/* Carta candle */}
    <svg
      viewBox="0 0 320 140"
      className="mt-3 h-32 w-full sm:h-36"
      role="img"
      aria-label="Gold price chart preview"
    >
      {[0.25, 0.5, 0.75].map((ratio) => (
        <line
          key={ratio}
          x1="0"
          x2="320"
          y1={140 * ratio}
          y2={140 * ratio}
          stroke="rgba(255,255,255,0.05)"
          strokeWidth="1"
        />
      ))}

      {/* Garis harga terakhir */}
      <line
        x1="0"
        x2="320"
        y1={toY(MOCK_LAST)}
        y2={toY(MOCK_LAST)}
        stroke="#FFB800"
        strokeWidth="1"
        strokeDasharray="3 3"
        opacity="0.5"
      />

      {MOCK_CANDLES.map(([open, high, low, close], index) => {
        const x = 6 + index * 17;
        const up = close >= open;
        const color = up ? '#0ecb81' : '#f6465d';
        const bodyTop = toY(Math.max(open, close));
        const bodyHeight = Math.max(1.5, Math.abs(toY(open) - toY(close)));

        return (
          <g key={index}>
            <line x1={x + 4.5} x2={x + 4.5} y1={toY(high)} y2={toY(low)} stroke={color} strokeWidth="1" />
            <rect x={x} y={bodyTop} width="9" height={bodyHeight} fill={color} rx="1" />
          </g>
        );
      })}
    </svg>

    {/* Metrik */}
    <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/5 pt-3">
      {[
        { label: 'RSI', value: '54.2' },
        { label: 'MACD', value: '+12.4' },
        { label: 'MA20', value: '4,102' },
      ].map((metric) => (
        <div key={metric.label}>
          <p className="text-[9px] uppercase tracking-wider text-text-tertiary">{metric.label}</p>
          <p className="mt-0.5 font-mono text-xs text-text-primary tabular-nums">{metric.value}</p>
        </div>
      ))}
    </div>
  </div>
);

/**
 * Landing page awam — laluan `/`.
 * Dibina dengan CSS/SVG sahaja (tiada imej berat) dan dwibahasa ID/EN.
 */
export const LandingPage: React.FC = () => {
  const { t, language, toggleLanguage } = useLangStore();
  const authStatus = useAuthStore((s) => s.status);
  const authenticated = authStatus === 'authenticated';
  const invited = useMemo(() => getStoredReferral() !== null, []);

  const primaryCta = invited ? t('landing.hero.ctaInvited') : t('landing.hero.cta');

  return (
    <div className="min-h-screen bg-bg-base text-text-primary">
      {/* ══ Navbar ══ */}
      <header className="sticky top-0 z-40 border-b border-white/5 bg-bg-base/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <a href="/" className="flex items-center gap-2.5 shrink-0" aria-label="BlackVant">
            <img src="/branding/logo-icon.svg" alt="BlackVant" className="h-8 w-8 object-contain" />
            <span className="font-display text-sm sm:text-base tracking-wider leading-none whitespace-nowrap">
              <span className="text-silver-500">BLACK</span>
              <span className="text-gold-500">VANT</span>
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm text-text-secondary">
            <a href="#features" className="hover:text-text-primary transition-colors">
              {t('landing.nav.features')}
            </a>
            <a href="#pricing" className="hover:text-text-primary transition-colors">
              {t('landing.nav.pricing')}
            </a>
            <a href="#affiliate" className="hover:text-text-primary transition-colors">
              {t('landing.nav.affiliate')}
            </a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={toggleLanguage}
              className="text-xs uppercase font-semibold tracking-wider text-text-secondary hover:text-text-primary transition-colors"
              aria-label={t('auth.language')}
            >
              {language}
            </button>

            {authenticated ? (
              <a
                href="/app"
                className="inline-flex items-center gap-1.5 rounded-md bg-accent-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
              >
                {t('landing.nav.dashboard')}
                <ArrowRight size={14} />
              </a>
            ) : (
              <>
                <a
                  href="/login"
                  className="hidden sm:inline-flex text-sm text-text-secondary hover:text-text-primary transition-colors px-1"
                >
                  {t('landing.nav.login')}
                </a>
                <a
                  href="/login"
                  className="inline-flex items-center gap-1.5 rounded-md bg-accent-primary px-3.5 py-2 text-xs sm:text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
                >
                  {t('landing.nav.getStarted')}
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* ══ Hero ══ */}
      <section className="mx-auto max-w-6xl px-5 sm:px-8 pt-12 sm:pt-20 pb-14 sm:pb-24">
        {invited && !authenticated && (
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-accent-primary/30 bg-accent-primary/5 px-3.5 py-1.5 text-xs text-accent-primary">
            <Gift size={13} strokeWidth={1.5} />
            {t('landing.invited')}
          </div>
        )}

        <div className="grid gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:items-center">
          <div>
            <p className="text-xs font-medium uppercase tracking-widest text-accent-primary">
              {t('landing.hero.tagline')}
            </p>

            <h1 className="mt-4 font-display text-4xl sm:text-5xl lg:text-6xl leading-[1.06] tracking-tight text-text-primary">
              {t('landing.hero.title')}
            </h1>

            <p className="mt-5 max-w-xl text-sm sm:text-base leading-relaxed text-text-secondary">
              {t('landing.hero.subtitle')}
            </p>

            <div className="mt-8 flex flex-col sm:flex-row gap-3">
              <a
                href="/login"
                className="inline-flex items-center justify-center gap-2 rounded-md bg-accent-primary px-5 py-3 text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
              >
                {primaryCta}
                <ArrowRight size={16} />
              </a>
              <a
                href="#features"
                className="inline-flex items-center justify-center rounded-md border border-white/10 px-5 py-3 text-sm font-medium text-text-primary hover:bg-white/5 transition-colors"
              >
                {t('landing.hero.secondary')}
              </a>
            </div>

            <dl className="mt-10 grid max-w-md grid-cols-3 gap-4 border-t border-white/5 pt-6">
              {[
                { value: t('landing.stats.assets'), label: t('landing.stats.assetsLabel') },
                { value: t('landing.stats.live'), label: t('landing.stats.liveLabel') },
                { value: t('landing.stats.scan'), label: t('landing.stats.scanLabel') },
              ].map((stat) => (
                <div key={stat.label}>
                  <dt className="font-mono text-lg text-text-primary">{stat.value}</dt>
                  <dd className="mt-1 text-[11px] leading-snug text-text-tertiary">{stat.label}</dd>
                </div>
              ))}
            </dl>
          </div>

          <HeroMock />
        </div>
      </section>

      {/* ══ Features ══ */}
      <section id="features" className="scroll-mt-20 border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-widest text-accent-primary">
              {t('landing.features.eyebrow')}
            </p>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl text-text-primary">
              {t('landing.features.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              {t('landing.features.subtitle')}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {[
              {
                icon: <Sparkles size={18} strokeWidth={1.5} />,
                title: t('landing.features.ai.title'),
                desc: t('landing.features.ai.desc'),
              },
              {
                icon: <Radar size={18} strokeWidth={1.5} />,
                title: t('landing.features.radar.title'),
                desc: t('landing.features.radar.desc'),
              },
              {
                icon: <Activity size={18} strokeWidth={1.5} />,
                title: t('landing.features.metrics.title'),
                desc: t('landing.features.metrics.desc'),
              },
            ].map((feature) => (
              <div
                key={feature.title}
                className="rounded-xl border border-white/10 bg-bg-panel/40 p-6 hover:border-white/20 transition-colors"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 bg-bg-base text-accent-primary">
                  {feature.icon}
                </div>
                <h3 className="mt-4 text-base font-semibold text-text-primary">{feature.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-text-secondary">{feature.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══ Pricing ══ */}
      <section id="pricing" className="scroll-mt-20 border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-24">
          <div className="max-w-2xl">
            <p className="text-xs font-medium uppercase tracking-widest text-accent-primary">
              {t('landing.pricing.eyebrow')}
            </p>
            <h2 className="mt-3 font-display text-2xl sm:text-3xl text-text-primary">
              {t('landing.pricing.title')}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-secondary">
              {t('landing.pricing.subtitle')}
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-2 max-w-3xl">
            {/* Free */}
            <div className="rounded-xl border border-accent-primary/25 bg-bg-panel/40 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium uppercase tracking-wider text-text-secondary">
                  {t('landing.pricing.freeTitle')}
                </h3>
              </div>
              <p className="mt-3 font-display text-3xl text-text-primary">
                {t('landing.pricing.freePrice')}
              </p>
              <p className="mt-2 text-sm text-text-secondary">{t('landing.pricing.freeDesc')}</p>
              <ul className="mt-5 space-y-2">
                {[
                  t('landing.features.metrics.title'),
                  t('landing.features.ai.title'),
                  t('landing.features.radar.title'),
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-text-secondary">
                    <Check size={14} className="text-accent-primary shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <a
                href="/login"
                className="mt-6 inline-flex w-full items-center justify-center rounded-md bg-accent-primary px-4 py-2.5 text-sm font-semibold text-bg-base hover:bg-accent-hover transition-colors"
              >
                {t('landing.pricing.freeCta')}
              </a>
            </div>

            {/* Pro */}
            <div className="rounded-xl border border-white/10 bg-bg-panel/20 p-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium uppercase tracking-wider text-text-secondary">
                  {t('landing.pricing.proTitle')}
                </h3>
                <span className="rounded-full border border-white/10 px-2.5 py-0.5 text-[10px] uppercase tracking-wider text-text-tertiary">
                  {t('landing.pricing.proPrice')}
                </span>
              </div>
              <p className="mt-3 font-display text-3xl text-text-tertiary">—</p>
              <p className="mt-2 text-sm text-text-secondary">{t('landing.pricing.proDesc')}</p>
              <ul className="mt-5 space-y-2">
                {[t('landing.pricing.proDesc')].map((item) => (
                  <li key={item} className="flex items-center gap-2 text-sm text-text-tertiary">
                    <Check size={14} className="text-text-tertiary shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
              <a
                href="/login"
                className="mt-6 inline-flex w-full items-center justify-center rounded-md border border-white/10 px-4 py-2.5 text-sm font-medium text-text-primary hover:bg-white/5 transition-colors"
              >
                {t('landing.pricing.proCta')}
              </a>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-text-tertiary">
            <span>{t('landing.pricing.note')}</span>
            <span className="rounded-full border border-white/10 px-2 py-0.5 uppercase tracking-wider">
              {t('landing.pricing.currencyNote')}
            </span>
          </div>
        </div>
      </section>

      {/* ══ Affiliate ══ */}
      <section id="affiliate" className="scroll-mt-20 border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-16 sm:py-20">
          <div className="grid gap-8 rounded-2xl border border-accent-primary/20 bg-accent-primary/[0.03] p-6 sm:p-10 lg:grid-cols-2 lg:items-center">
            <div>
              <p className="flex items-center gap-2 text-xs font-medium uppercase tracking-widest text-accent-primary">
                <Gift size={14} strokeWidth={1.5} />
                {t('landing.affiliate.eyebrow')}
              </p>
              <h2 className="mt-3 font-display text-2xl sm:text-3xl text-text-primary">
                {t('landing.affiliate.title')}
              </h2>
              <p className="mt-3 max-w-lg text-sm leading-relaxed text-text-secondary">
                {t('landing.affiliate.desc')}
              </p>
            </div>

            <div>
              <ul className="space-y-3">
                {[
                  t('landing.affiliate.perk1'),
                  t('landing.affiliate.perk2'),
                  t('landing.affiliate.perk3'),
                ].map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5 text-sm text-text-secondary">
                    <Check size={15} className="mt-0.5 text-accent-primary shrink-0" />
                    {perk}
                  </li>
                ))}
              </ul>
              <a
                href="/login"
                className="mt-6 inline-flex items-center gap-2 rounded-md border border-accent-primary/40 bg-accent-primary/10 px-4 py-2.5 text-sm font-medium text-accent-primary hover:bg-accent-primary/15 transition-colors"
              >
                {t('landing.affiliate.cta')}
                <ArrowRight size={15} />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* ══ Footer ══ */}
      <footer className="border-t border-white/5">
        <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12">
          <div className="grid gap-8 md:grid-cols-[1.6fr_1fr_1fr]">
            <div>
              <div className="flex items-center gap-2.5">
                <img src="/branding/logo-icon.svg" alt="BlackVant" className="h-7 w-7 object-contain" />
                <span className="font-display text-sm tracking-wider leading-none">
                  <span className="text-silver-500">BLACK</span>
                  <span className="text-gold-500">VANT</span>
                </span>
              </div>
              <p className="mt-3 max-w-xs text-xs leading-relaxed text-text-tertiary">
                {t('landing.footer.tagline')}
              </p>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                {t('landing.footer.product')}
              </p>
              <ul className="mt-3 space-y-2 text-xs text-text-tertiary">
                <li><a href="#features" className="hover:text-text-primary transition-colors">{t('landing.nav.features')}</a></li>
                <li><a href="#pricing" className="hover:text-text-primary transition-colors">{t('landing.nav.pricing')}</a></li>
                <li><a href="#affiliate" className="hover:text-text-primary transition-colors">{t('landing.nav.affiliate')}</a></li>
              </ul>
            </div>

            <div>
              <p className="text-[11px] uppercase tracking-wider text-text-secondary font-medium">
                {t('landing.footer.account')}
              </p>
              <ul className="mt-3 space-y-2 text-xs text-text-tertiary">
                <li>
                  <a href={authenticated ? '/app' : '/login'} className="hover:text-text-primary transition-colors">
                    {authenticated ? t('landing.nav.dashboard') : t('landing.nav.login')}
                  </a>
                </li>
                <li>
                  <a href="/login" className="hover:text-text-primary transition-colors">
                    {t('landing.nav.getStarted')}
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-10 border-t border-white/5 pt-6">
            <p className="max-w-3xl text-[11px] leading-relaxed text-text-tertiary">
              {t('landing.footer.disclaimer')}
            </p>
            <p className="mt-4 text-[11px] text-text-tertiary">
              © {new Date().getFullYear()} BlackVant. {t('landing.footer.rights')}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
