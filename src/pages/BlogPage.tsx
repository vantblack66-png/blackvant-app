import type { ReactNode } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  Clock,
  Radio,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { LandingNav } from '../components/landing/LandingNav';
import { LandingFooter } from '../components/landing/LandingFooter';
import { EASE, fadeUp, staggerContainer, VIEWPORT } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';
import {
  categoryFor,
  formatBlogDate,
  formatBlogDateCompact,
  postUrl,
} from '../lib/blog';
import { getAllPosts, getBlogTags } from '../services/blogService';
import type { BlogPostMeta } from '../types/blog';

function StoryMeta({ post, compact = false }: { post: BlogPostMeta; compact?: boolean }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[10px] uppercase tracking-[0.14em] text-white/40">
      <span className="inline-flex items-center gap-1.5">
        <Clock size={11} strokeWidth={1.8} className="text-accent-primary/70" />
        {post.readingMinutes} min read
      </span>
      <span className="h-1 w-1 rounded-full bg-white/20" aria-hidden="true" />
      <time dateTime={post.date}>{compact ? formatBlogDateCompact(post.date) : formatBlogDate(post.date)}</time>
      <span className="h-1 w-1 rounded-full bg-white/20" aria-hidden="true" />
      <span>{post.author}</span>
    </div>
  );
}

function CategoryPill({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-sm border border-accent-primary/25 bg-accent-primary/[0.08] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
      {children}
    </span>
  );
}

const today = new Date().toISOString().slice(0, 10);

/**
 * Homepage `/` — "The Daily Signal", portal berita kewangan BlackVant.
 *
 * Susun atur akhbar kewangan: masthead, lead story, briefing terkini,
 * arkib topik dan CTA ke terminal. Laluan `/blog` lama dilencongkan ke sini.
 */
export function BlogPage() {
  const posts = getAllPosts();
  const featured = posts[0];
  const latest = posts.slice(1);
  const tags = getBlogTags();

  useSeo({
    title: 'The Daily Signal — Crypto, Gold & Macro Briefings | BlackVant',
    description:
      'BlackVant Daily Signal - AI-powered market news. Daily crypto, gold and macro briefings with verified price context and risk-first analysis.',
    path: '/',
    type: 'website',
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'Blog',
      name: 'The Daily Signal',
      description:
        'Daily crypto, gold and macro briefings from BlackVant Research.',
      url: 'https://blackvant.space/',
      publisher: {
        '@type': 'Organization',
        name: 'BlackVant',
        url: 'https://blackvant.space/',
      },
    },
  });

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#stories"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to stories
        </a>

        <LandingNav />

        <main>
          {/* ══════════ Masthead ══════════ */}
          <header className="relative overflow-hidden border-b border-white/[0.07]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="landing-grid absolute inset-0 opacity-40 [mask-image:radial-gradient(ellipse_75%_60%_at_60%_0%,#000_10%,transparent_100%)]" />
              <div className="absolute -top-52 right-[-8%] h-[520px] w-[520px] rounded-full bg-[radial-gradient(circle,rgba(255,184,0,0.13),transparent_68%)] blur-2xl" />
              <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-b from-transparent to-bg-base" />
            </div>

            <div className="mx-auto max-w-7xl px-5 sm:px-8">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] py-3.5 text-[9px] font-medium uppercase tracking-[0.22em] text-white/40">
                <span className="inline-flex items-center gap-2 text-white/60">
                  <Radio size={11} className="text-accent-primary" />
                  The Daily Signal
                </span>
                <span className="hidden items-center gap-2 sm:inline-flex">
                  <span className="h-1 w-1 rounded-full bg-accent-primary" aria-hidden="true" />
                  Independent market intelligence · by BlackVant Research
                </span>
                <time dateTime={today} className="font-mono tracking-[0.16em] text-white/35">
                  {formatBlogDateCompact(today)}
                </time>
              </div>

              <div className="grid gap-10 py-14 sm:py-16 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end lg:gap-16 lg:py-20">
                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={staggerContainer}
                  className="max-w-3xl"
                >
                  <motion.p
                    variants={fadeUp}
                    className="flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.28em] text-accent-primary"
                  >
                    <span className="h-px w-7 bg-accent-primary/60" aria-hidden="true" />
                    The Daily Signal · BlackVant Research
                  </motion.p>

                  <motion.h1
                    variants={fadeUp}
                    className="mt-6 text-balance text-[3.15rem] font-semibold leading-[0.94] tracking-[-0.055em] sm:text-[4.4rem] lg:text-[5.4rem]"
                  >
                    Markets,
                    <br />
                    <span className="text-gold-gradient">decoded.</span>
                  </motion.h1>

                  <motion.p
                    variants={fadeUp}
                    className="mt-6 max-w-2xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-base"
                  >
                    Crypto, gold and macro briefings written for traders who want context before
                    conviction. No hype — just the numbers, the narrative and the risk.
                  </motion.p>

                  <motion.div
                    variants={fadeUp}
                    className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-[10px] uppercase tracking-[0.16em] text-white/35"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Sparkles size={12} className="text-accent-primary" />
                      BlackVant Research
                    </span>
                    <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
                    <span>Published daily</span>
                    <span className="hidden h-3 w-px bg-white/15 sm:block" aria-hidden="true" />
                    <span>Independent · Not financial advice</span>
                  </motion.div>
                </motion.div>

                <motion.aside
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, delay: 0.15, ease: EASE }}
                  className="hidden border-l border-white/[0.09] pl-8 lg:block"
                  aria-label="Blog statistics"
                >
                  <p className="text-[9px] uppercase tracking-[0.22em] text-white/35">Briefings published</p>
                  <p className="mt-2 font-display text-5xl font-semibold leading-none text-text-primary">
                    {String(posts.length).padStart(2, '0')}
                  </p>
                  <p className="mt-4 flex items-center gap-2 text-[10px] uppercase tracking-[0.16em] text-accent-primary">
                    <TrendingUp size={12} strokeWidth={1.8} />
                    Signal, not noise
                  </p>
                </motion.aside>
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/[0.06] py-3.5 text-[9px] uppercase tracking-[0.18em]">
                  <span className="text-white/30">Topics</span>
                  {tags.slice(0, 8).map(({ tag, count }) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.025] px-2.5 py-1 text-white/45"
                    >
                      {tag}
                      <span className="font-mono text-[8px] text-accent-primary/70">{count}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </header>

          {/* ══════════ Lead story ══════════ */}
          <section id="stories" className="scroll-mt-24 border-b border-white/[0.07]">
            <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-14">
              {featured ? (
                <div className="grid gap-10 lg:grid-cols-[minmax(0,1.62fr)_minmax(290px,0.78fr)] lg:gap-12">
                  <motion.article
                    initial="hidden"
                    whileInView="visible"
                    viewport={VIEWPORT}
                    variants={fadeUp}
                  >
                    <a href={postUrl(featured)} className="group block">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="bg-accent-primary px-2 py-1 text-[9px] font-bold uppercase tracking-[0.18em] text-ink">
                          Lead story
                        </span>
                        <CategoryPill>{categoryFor(featured.tags)}</CategoryPill>
                        <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">
                          {formatBlogDateCompact(featured.date)}
                        </span>
                      </div>

                      <h2 className="mt-6 max-w-3xl text-balance text-[2.15rem] font-semibold leading-[1.02] tracking-[-0.045em] text-text-primary transition-colors duration-300 group-hover:text-accent-highlight sm:text-[2.9rem] lg:text-[3.15rem]">
                        {featured.title}
                      </h2>

                      <p className="mt-5 max-w-2xl text-pretty text-[14.5px] leading-relaxed text-white/55 sm:text-[15px]">
                        {featured.description}
                      </p>

                      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                        <StoryMeta post={featured} />
                        <span className="inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                          Read briefing
                          <ArrowUpRight
                            size={14}
                            strokeWidth={2.1}
                            className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                          />
                        </span>
                      </div>
                    </a>

                    <div className="mt-8 grid grid-cols-3 divide-x divide-white/[0.08] border-y border-white/[0.08]">
                      {[
                        { label: 'Section', value: categoryFor(featured.tags) },
                        { label: 'Published', value: formatBlogDateCompact(featured.date) },
                        { label: 'Read time', value: `${featured.readingMinutes} min` },
                      ].map((item) => (
                        <div key={item.label} className="px-3 py-3.5 first:pl-0 last:pr-0 sm:px-5">
                          <p className="text-[8px] uppercase tracking-[0.2em] text-white/30">{item.label}</p>
                          <p className="mt-1.5 truncate text-[11px] font-medium text-white/65">{item.value}</p>
                        </div>
                      ))}
                    </div>
                  </motion.article>

                  <aside className="lg:border-l lg:border-white/[0.08] lg:pl-10">
                    <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3">
                      <h2 className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-white/55">
                        <span className="h-1 w-1 rounded-full bg-accent-primary" aria-hidden="true" />
                        Latest briefings
                      </h2>
                      <span className="font-mono text-[8px] uppercase tracking-[0.14em] text-white/25">
                        Updated
                      </span>
                    </div>

                    <ol className="divide-y divide-white/[0.06]">
                      {posts.slice(0, 4).map((post, index) => (
                        <li key={post.slug}>
                          <a href={postUrl(post)} className="group flex gap-3 py-4">
                            <span className="mt-0.5 font-mono text-[10px] text-accent-primary/60">
                              {String(index + 1).padStart(2, '0')}
                            </span>
                            <span className="min-w-0">
                              <span className="block text-[13px] font-medium leading-snug tracking-[-0.01em] text-white/70 transition-colors group-hover:text-text-primary">
                                {post.title}
                              </span>
                              <span className="mt-1.5 flex items-center gap-2 text-[8.5px] uppercase tracking-[0.14em] text-white/30">
                                {categoryFor(post.tags)}
                                <span className="h-0.5 w-0.5 rounded-full bg-white/25" aria-hidden="true" />
                                {formatBlogDateCompact(post.date)}
                              </span>
                            </span>
                          </a>
                        </li>
                      ))}
                    </ol>

                    <div className="mt-2 rounded-xl border border-white/[0.08] bg-white/[0.02] p-4">
                      <p className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                        <BookOpen size={12} strokeWidth={1.8} />
                        The newsroom standard
                      </p>
                      <p className="mt-2.5 text-[11px] leading-relaxed text-white/45">
                        Every briefing starts with verified numbers, separates observation from
                        interpretation, and ends with risk — never a promise.
                      </p>
                    </div>

                    <a
                      href="/app"
                      className="group mt-4 flex items-center justify-between gap-3 rounded-xl border border-accent-primary/25 bg-accent-primary/[0.06] p-4 transition-colors hover:border-accent-primary/45 hover:bg-accent-primary/[0.1]"
                    >
                      <span>
                        <span className="block text-[9px] uppercase tracking-[0.18em] text-accent-primary">
                          Live market terminal
                        </span>
                        <span className="mt-1 block text-[13px] font-semibold text-text-primary">
                          Trade the signal, not the story
                        </span>
                      </span>
                      <ArrowUpRight
                        size={16}
                        className="shrink-0 text-accent-primary transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    </a>
                  </aside>
                </div>
              ) : (
                <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] px-6 py-16 text-center">
                  <BookOpen size={26} className="mx-auto text-accent-primary" />
                  <h2 className="mt-4 text-xl font-semibold">The first briefing is being prepared.</h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/50">
                    Daily crypto, gold and macro notes will appear here. In the meantime, open the
                    terminal for live market intelligence.
                  </p>
                  <a
                    href="/app"
                    className="mt-6 inline-flex items-center gap-2 rounded-full bg-accent-primary px-5 py-2.5 text-xs font-semibold text-ink"
                  >
                    Open terminal
                    <ArrowUpRight size={14} />
                  </a>
                </div>
              )}
            </div>
          </section>

          {/* ══════════ More stories ══════════ */}
          {latest.length > 0 && (
            <section className="border-b border-white/[0.07]">
              <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
                <div className="flex items-end justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <div>
                    <p className="flex items-center gap-2 text-[9px] font-semibold uppercase tracking-[0.22em] text-accent-primary">
                      <span className="h-px w-5 bg-accent-primary/60" aria-hidden="true" />
                      The archive
                    </p>
                    <h2 className="mt-2 text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
                      More briefings
                    </h2>
                  </div>
                  <span className="hidden font-mono text-[9px] uppercase tracking-[0.16em] text-white/25 sm:block">
                    {latest.length} {latest.length === 1 ? 'story' : 'stories'}
                  </span>
                </div>

                <motion.div
                  initial="hidden"
                  whileInView="visible"
                  viewport={VIEWPORT}
                  variants={staggerContainer}
                  className="grid gap-px overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.08] sm:grid-cols-2 lg:grid-cols-3"
                >
                  {latest.map((post) => (
                    <motion.article key={post.slug} variants={fadeUp} className="group bg-bg-panel/60">
                      <a href={postUrl(post)} className="flex h-full flex-col p-5 sm:p-6">
                        <div className="flex items-center justify-between gap-3">
                          <CategoryPill>{categoryFor(post.tags)}</CategoryPill>
                          <span className="font-mono text-[8px] uppercase tracking-[0.12em] text-white/25">
                            {formatBlogDateCompact(post.date)}
                          </span>
                        </div>
                        <h3 className="mt-4 text-[17px] font-semibold leading-snug tracking-[-0.02em] text-text-primary transition-colors group-hover:text-accent-highlight">
                          {post.title}
                        </h3>
                        <p className="mt-2.5 line-clamp-3 text-[12px] leading-relaxed text-white/45">
                          {post.description}
                        </p>
                        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                          <span className="inline-flex items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-white/30">
                            <Clock size={10} className="text-accent-primary/60" />
                            {post.readingMinutes} min
                          </span>
                          <ChevronRight
                            size={15}
                            className="text-white/20 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-accent-primary"
                          />
                        </div>
                      </a>
                    </motion.article>
                  ))}
                </motion.div>
              </div>
            </section>
          )}

          {/* ══════════ CTA ══════════ */}
          <section className="relative overflow-hidden">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="absolute left-1/2 top-1/2 h-[360px] w-[760px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.08),transparent_70%)] blur-3xl" />
            </div>

            <div className="mx-auto max-w-7xl px-5 py-14 sm:px-8 sm:py-16">
              <div className="relative overflow-hidden rounded-2xl border border-accent-primary/20 bg-[linear-gradient(115deg,rgba(255,184,0,0.09),rgba(255,184,0,0.015)_42%,rgba(255,255,255,0.5))] p-6 dark:bg-[linear-gradient(115deg,rgba(255,184,0,0.09),rgba(255,184,0,0.015)_42%,rgba(7,7,10,0.4))] sm:p-8">
                <div className="landing-grid absolute inset-0 opacity-20" aria-hidden="true" />
                <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
                  <div className="max-w-xl">
                    <p className="text-[9px] font-semibold uppercase tracking-[0.22em] text-accent-primary">
                      From briefing to execution
                    </p>
                    <h2 className="mt-2.5 text-balance text-2xl font-semibold tracking-[-0.035em] sm:text-3xl">
                      Read the market. Then watch it move.
                    </h2>
                    <p className="mt-3 text-[12.5px] leading-relaxed text-white/50">
                      BlackVant pairs editorial context with a live intelligence terminal for crypto,
                      gold and silver.
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2.5 sm:items-end">
                    <a
                      href="/app"
                      className="group inline-flex items-center justify-center gap-2 rounded-full bg-accent-primary px-5 py-3 text-xs font-semibold text-ink transition-all duration-300 hover:bg-accent-hover hover:shadow-[0_0_34px_-8px_rgba(255,184,0,0.6)]"
                    >
                      Open the terminal
                      <ArrowUpRight
                        size={14}
                        strokeWidth={2.2}
                        className="transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    </a>
                    <a
                      href="/about"
                      className="text-center text-[10px] uppercase tracking-[0.16em] text-white/35 transition-colors hover:text-white/60 sm:text-right"
                    >
                      About BlackVant
                    </a>
                  </div>
                </div>
              </div>
            </div>
          </section>
        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
}

export default BlogPage;
