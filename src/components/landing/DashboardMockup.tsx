import { motion } from 'framer-motion';
import { ArrowUpRight, BrainCircuit, ShieldCheck, Zap } from 'lucide-react';
import { EASE } from './motion';

const AREA_PATH =
  'M0 128 C22 124 34 132 54 116 C74 100 88 112 108 96 C128 80 142 94 162 74 C182 54 198 72 218 58 C238 44 254 62 274 44 C294 26 310 46 330 30 C350 14 368 30 388 20 C408 10 428 22 448 10 C462 3 472 8 480 4 L480 160 L0 160 Z';

const LINE_PATH =
  'M0 128 C22 124 34 132 54 116 C74 100 88 112 108 96 C128 80 142 94 162 74 C182 54 198 72 218 58 C238 44 254 62 274 44 C294 26 310 46 330 30 C350 14 368 30 388 20 C408 10 428 22 448 10 C462 3 472 8 480 4';

/**
 * Mockup terminal untuk hero — dibina dengan CSS/SVG (tiada imej berat).
 * Semua angka adalah simulasi dan dilabel sedemikian.
 */
export function DashboardMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[560px] lg:mx-0">
      {/* Cahaya ambient di belakang terminal */}
      <div
        aria-hidden="true"
        className="absolute -inset-10 -z-10 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(255,184,0,0.16),transparent_65%)] blur-2xl"
      />

      {/* Kad terapung — signal */}
      <motion.div
        initial={{ opacity: 0, x: -18, y: 12 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ delay: 0.75, duration: 0.8, ease: EASE }}
        className="absolute -left-3 top-[23%] z-20 hidden sm:block lg:-left-10"
      >
        <motion.div
          animate={{ y: [0, -9, 0] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="rounded-xl border border-white/10 bg-[#0C0C12]/90 p-3 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        >
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-up/10 text-up">
              <ArrowUpRight size={14} strokeWidth={2} />
            </span>
            <div>
              <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">AI signal</p>
              <p className="text-[11px] font-semibold text-text-primary">BUY · XAU/USD</p>
            </div>
          </div>
          <div className="mt-2.5 flex items-center justify-between gap-6 border-t border-white/[0.06] pt-2">
            <span className="text-[9px] text-white/35">Confidence</span>
            <span className="font-mono text-[10px] text-accent-primary">87.4%</span>
          </div>
        </motion.div>
      </motion.div>

      {/* Kad terapung — latency */}
      <motion.div
        initial={{ opacity: 0, x: 18, y: 12 }}
        animate={{ opacity: 1, x: 0, y: 0 }}
        transition={{ delay: 0.95, duration: 0.8, ease: EASE }}
        className="absolute -bottom-5 right-2 z-20 sm:-right-4 lg:-right-8"
      >
        <motion.div
          animate={{ y: [0, 8, 0] }}
          transition={{ duration: 6.5, repeat: Infinity, ease: 'easeInOut' }}
          className="flex items-center gap-2.5 rounded-xl border border-accent-primary/20 bg-[#0C0C12]/90 px-3.5 py-2.5 shadow-[0_18px_50px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent-primary/10 text-accent-primary">
            <Zap size={13} strokeWidth={2} />
          </span>
          <div>
            <p className="text-[9px] uppercase tracking-[0.16em] text-white/35">Execution</p>
            <p className="font-mono text-[12px] font-semibold text-text-primary">
              42<span className="text-[9px] text-white/40">ms</span>
            </p>
          </div>
        </motion.div>
      </motion.div>

      {/* Terminal */}
      <motion.div
        initial={{ opacity: 0, y: 32, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 1, ease: EASE }}
      >
        <motion.div
          animate={{ y: [0, -10, 0] }}
          transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}
          className="relative rounded-[26px] border border-white/[0.12] bg-white/[0.035] p-1.5 shadow-[0_50px_140px_-50px_rgba(0,0,0,0.95)] backdrop-blur-xl"
        >
          {/* Hairline gold di tepi atas */}
          <div
            aria-hidden="true"
            className="absolute inset-x-16 top-0 h-px bg-gradient-to-r from-transparent via-accent-primary/70 to-transparent"
          />

          <div
            role="img"
            aria-label="Illustrative BlackVant terminal showing a BUY signal for gold, 87.4 percent model confidence and 42 millisecond execution latency"
            className="overflow-hidden rounded-[20px] border border-white/[0.08] bg-[#09090E]"
          >
            {/* Bar tetingkap */}
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2.5">
                <span className="flex gap-1.5" aria-hidden="true">
                  <span className="h-1.5 w-1.5 rounded-full bg-white/15" />
                  <span className="h-1.5 w-1.5 rounded-full bg-white/15" />
                  <span className="h-1.5 w-1.5 rounded-full bg-white/15" />
                </span>
                <span className="ml-1 hidden font-display text-[9px] uppercase tracking-[0.2em] text-white/45 sm:inline">
                  BlackVant / Neural Terminal
                </span>
                <span className="font-display text-[9px] uppercase tracking-[0.2em] text-white/45 sm:hidden">
                  Neural Terminal
                </span>
              </div>
              <span className="flex items-center gap-1.5 rounded-full border border-up/20 bg-up/[0.07] px-2 py-0.5 text-[8px] font-medium uppercase tracking-[0.16em] text-up">
                <span className="h-1 w-1 animate-pulse-soft rounded-full bg-up" />
                Live
              </span>
            </div>

            <div className="p-4 sm:p-5">
              {/* Nilai portfolio */}
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[9px] uppercase tracking-[0.18em] text-white/35">
                    Portfolio intelligence
                  </p>
                  <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-text-primary sm:text-[28px]">
                    $2,847,320
                    <span className="text-white/30">.50</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-[11px] font-medium text-up">+12.4%</p>
                  <p className="mt-1 text-[9px] text-white/30">30d simulated</p>
                </div>
              </div>

              {/* Carta */}
              <div className="relative mt-5">
                <div className="absolute inset-x-0 top-0 flex justify-between text-[8px] text-white/20">
                  <span>2,900</span>
                  <span>1D</span>
                </div>
                <svg
                  viewBox="0 0 480 160"
                  className="h-36 w-full sm:h-40"
                  aria-hidden="true"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <linearGradient id="hero-area" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFB800" stopOpacity="0.28" />
                      <stop offset="100%" stopColor="#FFB800" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id="hero-line" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#B8860B" />
                      <stop offset="55%" stopColor="#FFB800" />
                      <stop offset="100%" stopColor="#FFE27A" />
                    </linearGradient>
                  </defs>

                  {[40, 80, 120].map((y) => (
                    <line
                      key={y}
                      x1="0"
                      x2="480"
                      y1={y}
                      y2={y}
                      stroke="rgba(255,255,255,0.055)"
                      strokeDasharray="2 6"
                    />
                  ))}

                  <path d={AREA_PATH} fill="url(#hero-area)" />
                  <path
                    d={LINE_PATH}
                    fill="none"
                    stroke="url(#hero-line)"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  <circle cx="480" cy="4" r="3" fill="#FFE27A" />
                  <circle cx="480" cy="4" r="7" fill="#FFB800" fillOpacity="0.18" />
                </svg>

                <div className="mt-1 flex items-center justify-between border-t border-white/[0.05] pt-3">
                  <div className="flex items-center gap-1">
                    {['1H', '1D', '1W', '1M'].map((range) => (
                      <span
                        key={range}
                        className={`rounded px-2 py-1 text-[9px] ${
                          range === '1M'
                            ? 'bg-white/[0.07] text-text-primary'
                            : 'text-white/30'
                        }`}
                      >
                        {range}
                      </span>
                    ))}
                  </div>
                  <span className="flex items-center gap-1.5 text-[9px] text-white/30">
                    <BrainCircuit size={11} className="text-accent-primary" />
                    Neural engine v4.2
                  </span>
                </div>
              </div>

              {/* Metrik bawah */}
              <div className="mt-4 grid grid-cols-3 gap-1.5">
                {[
                  { label: 'Confidence', value: '87.4%', tone: 'text-accent-primary' },
                  { label: 'Latency', value: '42ms', tone: 'text-text-primary' },
                  { label: 'Risk', value: 'LOW', tone: 'text-up' },
                ].map((metric) => (
                  <div
                    key={metric.label}
                    className="rounded-lg border border-white/[0.06] bg-white/[0.02] px-2.5 py-2"
                  >
                    <p className="text-[8px] uppercase tracking-[0.14em] text-white/30">
                      {metric.label}
                    </p>
                    <p className={`mt-1 font-mono text-[11px] font-medium ${metric.tone}`}>
                      {metric.value}
                    </p>
                  </div>
                ))}
              </div>

              {/* Signal aktif */}
              <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-accent-primary/20 bg-accent-primary/[0.055] px-3 py-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-primary/15 text-accent-primary">
                    <ArrowUpRight size={13} strokeWidth={2.2} />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-semibold text-text-primary">
                      BUY · XAU/USD
                    </p>
                    <p className="truncate text-[9px] text-white/35">
                      Breakout confirmed · 1H
                    </p>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <p className="font-mono text-[10px] text-up">+1.82%</p>
                  <p className="text-[8px] text-white/30">target</p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-white/[0.06] px-4 py-2.5 sm:px-5">
              <span className="text-[8px] text-white/25">
                Illustrative interface · Simulated figures
              </span>
              <span className="flex items-center gap-1 text-[8px] text-white/25">
                <ShieldCheck size={9} />
                Zero-trust
              </span>
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
