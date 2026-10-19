import { useState } from 'react';
import type { FormEvent } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Download,
  LockKeyhole,
  Mail,
} from 'lucide-react';
import { EASE } from './motion';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTACT_EMAIL = 'support@blackvant.space';

const THESIS_POINTS = [
  'Category-defining AI infrastructure for global markets',
  'Institutional team across quant research, engineering and compliance',
  'Capital-efficient go-to-market with a live product in private beta',
];

const ROUND_FACTS = [
  { label: 'Round', value: 'Strategic seed' },
  { label: 'Allocation', value: 'Limited' },
  { label: 'Reply', value: '< 48h' },
];

export function InvestorForm() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const mailtoHref = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(
    'Investor one-pager request — BlackVant',
  )}&body=${encodeURIComponent(
    `Hi BlackVant team,\n\nI would like to request the investor one-pager and details on the current round.\n\nWork email: ${email.trim()}\n\nThank you.`,
  )}`;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = email.trim();

    if (!EMAIL_PATTERN.test(value)) {
      setError('Enter a valid work email address.');
      return;
    }

    setError(null);
    setSent(true);
    // Tiada backend lead-store: buka draf e-mel yang telah diisi.
    // Ini mengekalkan privasi pelawat dan tetap memberi saluran hubungan.
    window.location.href = mailtoHref;
  };

  const reset = () => {
    setSent(false);
    setEmail('');
    setError(null);
  };

  return (
    <section id="investor" className="relative scroll-mt-24 border-t border-white/[0.06]">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute bottom-[-20%] left-1/2 h-[520px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.09),transparent_68%)] blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-5 py-20 sm:px-8 sm:py-24 lg:py-28">
        <motion.div
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '0px 0px -80px 0px' }}
          transition={{ duration: 0.8, ease: EASE }}
          className="relative overflow-hidden rounded-[28px] border border-accent-primary/[0.18] bg-[linear-gradient(135deg,rgba(255,184,0,0.075),rgba(255,255,255,0.028)_42%,rgba(255,255,255,0.012))] p-6 backdrop-blur-md sm:p-10 lg:p-14"
        >
          <div
            aria-hidden="true"
            className="landing-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_70%_80%_at_20%_20%,#000_10%,transparent_100%)]"
          />
          <div
            aria-hidden="true"
            className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.16),transparent_68%)] blur-2xl"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-24 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/50 to-transparent"
          />

          <div className="relative grid gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-start lg:gap-16">
            {/* Thesis */}
            <div>
              <p className="flex items-center gap-3 text-[10px] font-medium uppercase tracking-[0.24em] text-accent-primary">
                <span className="h-px w-6 bg-accent-primary/60" aria-hidden="true" />
                Investor corner
              </p>

              <h2 className="mt-5 text-balance text-4xl font-semibold leading-[1.02] tracking-[-0.04em] text-text-primary sm:text-5xl lg:text-[3.4rem]">
                Partner with
                <br />
                <span className="text-gold-gradient">the Future.</span>
              </h2>

              <p className="mt-6 max-w-lg text-pretty text-[14px] leading-relaxed text-white/60 sm:text-[15px]">
                We are opening a limited allocation to strategic investors who share
                our conviction: the next decade of market infrastructure will be built
                by AI-native systems, not retrofitted legacy platforms.
              </p>

              <ul className="mt-7 space-y-3">
                {THESIS_POINTS.map((point) => (
                  <li key={point} className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent-primary/15">
                      <Check size={10} strokeWidth={3} className="text-accent-primary" />
                    </span>
                    <span className="text-[12.5px] leading-relaxed text-white/55">{point}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-8 grid max-w-lg grid-cols-3 gap-2 border-y border-white/[0.08] py-5">
                {ROUND_FACTS.map((fact) => (
                  <div key={fact.label}>
                    <p className="text-[9px] uppercase tracking-[0.16em] text-white/40">
                      {fact.label}
                    </p>
                    <p className="mt-1.5 text-[12px] font-medium text-text-primary">{fact.value}</p>
                  </div>
                ))}
              </div>

              <p className="mt-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-white/50">
                <span>Investor relations</span>
                <a
                  href={`mailto:${CONTACT_EMAIL}?subject=BlackVant%20investor%20enquiry`}
                  className="inline-flex items-center gap-1 text-accent-primary/90 transition-colors hover:text-accent-primary"
                >
                  {CONTACT_EMAIL}
                  <ArrowUpRight size={12} />
                </a>
              </p>
            </div>

            {/* Form */}
            <div className="rounded-2xl border border-white/[0.1] bg-[#0A0A0F]/70 p-5 shadow-[0_30px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-accent-primary/20 bg-accent-primary/[0.08] text-accent-primary">
                    <Download size={14} strokeWidth={1.9} />
                  </span>
                  <div>
                    <p className="text-[12px] font-semibold text-text-primary">
                      Investor one-pager
                    </p>
                    <p className="text-[9px] uppercase tracking-[0.14em] text-white/40">
                      Private placement
                    </p>
                  </div>
                </div>
                <span className="rounded-full border border-white/[0.08] px-2 py-0.5 text-[8px] uppercase tracking-[0.14em] text-white/40">
                  On request
                </span>
              </div>

              <p className="mt-5 text-[12px] leading-relaxed text-white/50">
                Get the condensed thesis, traction metrics, architecture overview and
                roadmap in one document.
              </p>

              <AnimatePresence mode="wait" initial={false}>
                {sent ? (
                  <motion.div
                    key="success"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -10 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="mt-6"
                    aria-live="polite"
                  >
                    <div className="rounded-xl border border-up/20 bg-up/[0.055] p-4">
                      <div className="flex items-start gap-2.5">
                        <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-up" />
                        <div>
                          <p className="text-[12px] font-semibold text-text-primary">
                            Your email draft is ready.
                          </p>
                          <p className="mt-1 text-[11px] leading-relaxed text-white/45">
                            Send the pre-filled message to complete your request. We
                            reply with the one-pager within two business days.
                          </p>
                        </div>
                      </div>
                    </div>

                    <a
                      href={mailtoHref}
                      className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent-primary px-4 py-3 text-[12px] font-semibold text-[#07070A] transition-colors hover:bg-accent-hover"
                    >
                      Open email draft
                      <ArrowUpRight size={14} strokeWidth={2.2} />
                    </a>

                    <button
                      type="button"
                      onClick={reset}
                      className="mt-3 w-full text-center text-[10px] text-white/45 transition-colors hover:text-white/70"
                    >
                      Use a different email
                    </button>
                  </motion.div>
                ) : (
                  <motion.form
                    key="form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25 }}
                    onSubmit={handleSubmit}
                    className="mt-5"
                    noValidate
                  >
                    <label
                      htmlFor="investor-email"
                      className="text-[9px] font-medium uppercase tracking-[0.16em] text-white/45"
                    >
                      Work email
                    </label>

                    <div className="relative mt-2">
                      <Mail
                        size={15}
                        strokeWidth={1.7}
                        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-white/25"
                        aria-hidden="true"
                      />
                      <input
                        id="investor-email"
                        name="email"
                        type="email"
                        inputMode="email"
                        autoComplete="email"
                        placeholder="you@fund.com"
                        value={email}
                        onChange={(event) => {
                          setEmail(event.target.value);
                          if (error) setError(null);
                        }}
                        aria-invalid={error ? 'true' : 'false'}
                        aria-describedby={error ? 'investor-email-error' : undefined}
                        className={`h-11 w-full rounded-xl border bg-white/[0.03] pl-10 pr-3 text-[13px] text-text-primary outline-none transition-colors placeholder:text-white/30 focus:bg-white/[0.05] ${
                          error
                            ? 'border-down/50 focus:border-down/70'
                            : 'border-white/[0.1] focus:border-accent-primary/50'
                        }`}
                      />
                    </div>

                    <div aria-live="polite">
                      {error && (
                        <p
                          id="investor-email-error"
                          className="mt-2 flex items-center gap-1.5 text-[10px] text-down"
                        >
                          <AlertCircle size={11} />
                          {error}
                        </p>
                      )}
                    </div>

                    <button
                      type="submit"
                      className="group mt-3 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-accent-primary px-4 py-3 text-[12px] font-semibold text-[#07070A] transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_34px_-10px_rgba(255,184,0,0.7)]"
                    >
                      Download Investor One-Pager
                      <Download
                        size={14}
                        strokeWidth={2.1}
                        className="transition-transform duration-300 group-hover:translate-y-0.5"
                      />
                    </button>

                    <p className="mt-3 flex items-start gap-1.5 text-[9px] leading-relaxed text-white/40">
                      <LockKeyhole size={10} className="mt-0.5 shrink-0" />
                      Requests open a pre-filled email. No data is stored on this site.
                    </p>

                    <p className="mt-4 border-t border-white/[0.06] pt-4 text-center text-[10px] text-white/50">
                      Join our exclusive waitlist.{' '}
                      <span className="text-white/40">No spam, unsubscribe anytime.</span>
                    </p>
                  </motion.form>
                )}
              </AnimatePresence>

              <p className="mt-4 text-center text-[9px] leading-relaxed text-white/35">
                For accredited and professional investors only. This page is not an
                offer to sell securities.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
