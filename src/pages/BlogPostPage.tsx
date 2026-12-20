import { useEffect, useMemo, useState } from 'react';
import { MotionConfig, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock,
  Link2,
  Radio,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import { PublicNav } from '../design-system';
import { LandingFooter } from '../components/landing/LandingFooter';
import { MarkdownArticle } from '../components/blog/MarkdownArticle';
import { KeyTakeaways } from '../components/blog/KeyTakeaways';
import { AuthorMethodology } from '../components/blog/AuthorMethodology';
import { EASE } from '../components/landing/motion';
import { useSeo } from '../hooks/useSeo';
import NotFoundScreen from '../components/NotFoundScreen';
import {
  categoryFor,
  formatBlogDate,
  formatBlogDateCompact,
  postUrl,
  relatedPosts,
  stripPromoText,
} from '../lib/blog';
import { extractHeadings, parseMarkdown } from '../lib/markdown';
import { getAllPosts, getPostBySlug, loadPostContent } from '../services/blogService';

const SITE_URL = 'https://blackvant.space';

function ReadingProgress() {
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(scrollable > 0 ? Math.min(100, Math.max(0, (window.scrollY / scrollable) * 100)) : 0);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div
      className="fixed left-0 z-40 h-[2px] bg-gradient-to-r from-accent-dark via-accent-primary to-accent-highlight transition-[width] duration-150"
      style={{ top: 'calc(72px + env(safe-area-inset-top))', width: `${progress}%` }}
      aria-hidden="true"
    />
  );
}

function ShareActions({ url, title }: { url: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const encodedUrl = encodeURIComponent(url);
  const encodedTitle = encodeURIComponent(title);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2200);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <span className="mr-1 hidden text-[9px] uppercase tracking-[0.16em] text-white/30 sm:inline">
        Share
      </span>
      <a
        href={`https://twitter.com/intent/tweet?url=${encodedUrl}&text=${encodedTitle}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on X"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.09] text-[11px] font-semibold text-white/50 transition-colors hover:border-accent-primary/40 hover:text-accent-primary"
      >
        X
      </a>
      <a
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Share on LinkedIn"
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.09] text-[10px] font-semibold lowercase text-white/50 transition-colors hover:border-accent-primary/40 hover:text-accent-primary"
      >
        in
      </a>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? 'Link copied' : 'Copy article link'}
        className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/[0.09] text-white/50 transition-colors hover:border-accent-primary/40 hover:text-accent-primary"
      >
        {copied ? <Check size={13} /> : <Link2 size={13} />}
      </button>
    </div>
  );
}

interface BlogPostPageProps {
  slug: string;
}

/**
 * Halaman artikel `/blog/:slug`.
 * Markdown diambil daripada `public/blog/<fail>.md` dan dirender sebagai
 * artikel editorial tanpa HTML mentah.
 */
export function BlogPostPage({ slug }: BlogPostPageProps) {
  const post = getPostBySlug(slug);
  const [content, setContent] = useState('');
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [retryToken, setRetryToken] = useState(0);

  useEffect(() => {
    if (!post) return;
    let active = true;

    loadPostContent(post)
      .then((markdown) => {
        if (!active) return;
        setContent(markdown);
        setStatus('ready');
      })
      .catch(() => {
        if (!active) return;
        setStatus('error');
      });

    return () => {
      active = false;
    };
  }, [post, retryToken]);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [slug]);

  const blocks = useMemo(() => parseMarkdown(content), [content]);
  const headings = useMemo(() => extractHeadings(blocks), [blocks]);
  const related = useMemo(
    () => (post ? relatedPosts(post, getAllPosts(), 3) : []),
    [post],
  );

  /** Key Takeawaks — daripada frontmatter atau auto-generated daripada first paragraph. */
  const keyTakeaways = useMemo(() => {
    if (post?.keyTakeaways?.length) return post.keyTakeaways;
    const firstPara = blocks.find((b) => b.type === 'paragraph');
    if (!firstPara) return [];
    const text = firstPara.text;
    const sentences = text.split(/(?<=[.!?])\s+/).filter(Boolean);
    return sentences.slice(0, 4);
  }, [post, blocks]);

  /** Sumber rujukan — daripada frontmatter atau parse dari blok markdown "Sources". */
  const extractedSources = useMemo(() => {
    if (post?.sources?.length) return post.sources;
    const sourceBlocks: Array<{ name: string; url: string }> = [];
    let inSources = false;
    for (const block of blocks) {
      if (block.type === 'heading' && block.text.toLowerCase() === 'sources') {
        inSources = true;
        continue;
      }
      if (inSources && block.type === 'list') {
        block.items.forEach((item) => {
          const match = item.match(/^\[([^\]]+)\]\(([^)\s]+)\)/);
          if (match) sourceBlocks.push({ name: match[1], url: match[2] });
        });
      }
      if (inSources && block.type === 'heading') break;
    }
    return sourceBlocks;
  }, [post, blocks]);

  const articleUrl = `${SITE_URL}/blog/${slug}`;
  const jsonLd = useMemo(() => {
    if (!post) return undefined;

    return {
      '@context': 'https://schema.org',
      '@type': 'NewsArticle',
      headline: post.title,
      description: post.description,
      datePublished: `${post.date}T00:00:00Z`,
      dateModified: `${post.date}T00:00:00Z`,
      mainEntityOfPage: articleUrl,
      author: {
        '@type': 'Organization',
        name: post.author,
        url: SITE_URL,
      },
      publisher: {
        '@type': 'Organization',
        name: 'BlackVant',
        url: SITE_URL,
        logo: {
          '@type': 'ImageObject',
          url: `${SITE_URL}/branding/logo-mark.png`,
        },
      },
      articleSection: categoryFor(post.tags),
      keywords: post.tags.join(', '),
      image: [`${SITE_URL}/og-image.png`],
    };
  }, [post, articleUrl]);

  useSeo({
    title: post ? `${post.title} — The Daily Signal` : 'BlackVant — Article not found',
    description: post?.description ?? 'The briefing you are looking for is not available.',
    path: `/blog/${slug}`,
    type: 'article',
    publishedTime: post ? `${post.date}T00:00:00Z` : undefined,
    modifiedTime: post ? `${post.date}T00:00:00Z` : undefined,
    noindex: !post,
    jsonLd,
  });

  if (!post) return <NotFoundScreen />;

  return (
    <MotionConfig reducedMotion="user">
      <div
        id="top"
        className="min-h-screen overflow-x-clip bg-transparent text-text-primary selection:bg-accent-primary/30 selection:text-white"
      >
        <a
          href="#article-body"
          className="sr-only z-[60] rounded-full bg-accent-primary px-4 py-2 text-sm font-semibold text-ink focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to article
        </a>

        <PublicNav variant="landing" />
        <ReadingProgress />

        <main>
          {/* ══════════ Article header ══════════ */}
          <header className="relative overflow-hidden border-b border-white/[0.07]">
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
              <div className="landing-grid absolute inset-0 opacity-35 [mask-image:radial-gradient(ellipse_80%_70%_at_50%_0%,#000_10%,transparent_100%)]" />
              <div className="absolute -top-40 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse,rgba(255,184,0,0.1),transparent_68%)] blur-2xl" />
            </div>

            <div className="mx-auto max-w-7xl px-5 pb-10 pt-6 sm:px-8 sm:pb-12 sm:pt-8">
              <nav
                aria-label="Breadcrumb"
                className="flex flex-wrap items-center gap-1.5 text-[9px] uppercase tracking-[0.16em] text-white/35"
              >
                <a href="/research" className="transition-colors hover:text-white/65">
                  The Daily Signal
                </a>
                <ChevronRight size={10} className="text-white/20" aria-hidden="true" />
                <span className="text-accent-primary">{categoryFor(post.tags)}</span>
              </nav>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, ease: EASE }}
                className="mt-7 max-w-4xl"
              >
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 rounded-sm border border-accent-primary/25 bg-accent-primary/[0.08] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.18em] text-accent-primary">
                    <Radio size={10} strokeWidth={2} />
                    {categoryFor(post.tags)}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/30">
                    Briefing · {formatBlogDateCompact(post.date)}
                  </span>
                </div>

                <h1 className="mt-5 text-balance text-[2.35rem] font-semibold leading-[1.02] tracking-[-0.045em] text-text-primary sm:text-[3.2rem] lg:text-[3.65rem]">
                  {post.title}
                </h1>

                <p className="mt-5 max-w-3xl text-pretty text-[15px] leading-relaxed text-white/55 sm:text-[17px]">
                  {stripPromoText(post.description)}
                </p>

                <div className="mt-7 flex flex-col gap-4 border-t border-white/[0.08] pt-5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] uppercase tracking-[0.14em] text-white/40">
                    <span className="inline-flex items-center gap-1.5 text-white/60">
                      <UserRound size={12} className="text-accent-primary/80" strokeWidth={1.8} />
                      {post.author}
                    </span>
                    <span className="h-3 w-px bg-white/15" aria-hidden="true" />
                    <time dateTime={post.date}>{formatBlogDate(post.date)}</time>
                    <span className="h-3 w-px bg-white/15" aria-hidden="true" />
                    <span className="inline-flex items-center gap-1.5">
                      <Clock size={11} className="text-accent-primary/70" />
                      {post.readingMinutes} min read
                    </span>
                  </div>

                  <ShareActions url={articleUrl} title={post.title} />
                </div>
              </motion.div>
            </div>
          </header>

          {keyTakeaways.length > 0 && (
            <KeyTakeaways points={keyTakeaways} />
          )}

          {/* ══════════ Body ══════════ */}
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="grid gap-12 py-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16 lg:py-14">
              <div id="article-body" className="min-w-0 scroll-mt-28 lg:max-w-[760px]">
                {status === 'loading' && (
                  <div aria-busy="true" aria-label="Loading article" className="animate-pulse space-y-5">
                    <div className="h-4 w-11/12 rounded bg-white/[0.06]" />
                    <div className="h-4 w-full rounded bg-white/[0.06]" />
                    <div className="h-4 w-9/12 rounded bg-white/[0.06]" />
                    <div className="h-px w-full bg-white/[0.06]" />
                    <div className="h-4 w-full rounded bg-white/[0.06]" />
                    <div className="h-4 w-10/12 rounded bg-white/[0.06]" />
                    <div className="h-4 w-11/12 rounded bg-white/[0.06]" />
                    <div className="h-4 w-7/12 rounded bg-white/[0.06]" />
                  </div>
                )}

                {status === 'error' && (
                  <div role="alert" className="rounded-xl border border-accent-down/25 bg-accent-down/[0.06] p-6">
                    <p className="text-sm font-semibold text-text-primary">This briefing could not be loaded.</p>
                    <p className="mt-2 text-[12px] leading-relaxed text-white/50">
                      Check your connection and try again. You can also return to all market
                      briefings.
                    </p>
                    <div className="mt-5 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setStatus('loading');
                          setContent('');
                          setRetryToken((value) => value + 1);
                        }}
                        className="rounded-full bg-accent-primary px-4 py-2 text-[11px] font-semibold text-ink transition-colors hover:bg-accent-hover"
                      >
                        Try again
                      </button>
                        <a
                          href="/research"
                          className="rounded-full border border-white/15 px-4 py-2 text-[11px] font-medium text-white/70 transition-colors hover:bg-white/[0.05]"
                        >
                          All briefings
                        </a>
                    </div>
                  </div>
                )}

                {status === 'ready' && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.5, ease: EASE }}
                  >
                    <MarkdownArticle blocks={blocks} />

                    <div className="mt-10 flex flex-wrap items-center gap-2 border-t border-white/[0.08] pt-5">
                      <span className="mr-1 text-[9px] uppercase tracking-[0.16em] text-white/30">
                        Filed under
                      </span>
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-full border border-white/[0.09] bg-white/[0.025] px-2.5 py-1 text-[9px] uppercase tracking-[0.12em] text-white/45"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>

                    <div className="mt-6 flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex items-start gap-3">
                        <ShieldCheck size={18} className="mt-0.5 shrink-0 text-accent-primary" strokeWidth={1.7} />
                        <p className="max-w-xl text-[10.5px] leading-relaxed text-white/45">
                          <span className="font-medium text-white/65">Not financial advice.</span>{' '}
                          This briefing is market commentary, not a recommendation to buy or sell any
                          asset. Trading crypto and gold involves substantial risk of loss.
                        </p>
                      </div>
                      <ShareActions url={articleUrl} title={post.title} />
                    </div>

                    <AuthorMethodology
                      author={post.author}
                      sources={extractedSources}
                      dateModified={post.date}
                    />

                    <section
                      className="mt-8 rounded-lg border border-white/[0.08] bg-white/[0.02] p-5 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <h3 className="text-[9px] font-semibold uppercase tracking-[0.2em] text-accent-primary mb-2">
                          Data & Editorial Standards
                        </h3>
                        <p className="text-[10.5px] leading-relaxed text-white/55">
                          Market data is sourced from verified spot feeds and public exchanges. ETF flow data
                          comes from official fund filings. Central bank schedules are taken from published policy
                          calendars. All briefings separate observation from interpretation, and every briefing
                          ends with risk — never a promise.
                        </p>
                      </div>
                    </section>

                    <div className="mt-8">
                      <a
                        href="/research"
                        className="group inline-flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-white/45 transition-colors hover:text-accent-primary"
                      >
                        <ArrowLeft
                          size={13}
                          className="transition-transform duration-300 group-hover:-translate-x-0.5"
                        />
                        All market briefings
                      </a>
                    </div>
                  </motion.div>
                )}
              </div>

              {/* Sidebar desktop */}
              <aside className="hidden lg:block">
                <div className="sticky top-28 space-y-8">
                  {headings.length > 0 && (
                    <nav aria-label="In this briefing">
                      <p className="flex items-center gap-2 border-b border-white/[0.08] pb-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45">
                        <span className="h-1 w-1 rounded-full bg-accent-primary" aria-hidden="true" />
                        In this briefing
                      </p>
                      <ol className="mt-3 space-y-2.5">
                        {headings.map((heading) => (
                          <li key={heading.id} className={heading.level === 3 ? 'pl-3' : ''}>
                            <a
                              href={`#${heading.id}`}
                              className="block text-[11px] leading-snug text-white/40 transition-colors hover:text-accent-primary"
                            >
                              {heading.text}
                            </a>
                          </li>
                        ))}
                      </ol>
                    </nav>
                  )}

                  <div>
                    <p className="flex items-center gap-2 border-b border-white/[0.08] pb-3 text-[9px] font-semibold uppercase tracking-[0.2em] text-white/45">
                      <span className="h-1 w-1 rounded-full bg-accent-primary" aria-hidden="true" />
                      More briefings
                    </p>
                    {related.length > 0 ? (
                      <ul className="mt-3 divide-y divide-white/[0.06]">
                        {related.map((item) => (
                          <li key={item.slug}>
                            <a href={postUrl(item)} className="group block py-3">
                              <span className="text-[9px] uppercase tracking-[0.14em] text-accent-primary/70">
                                {categoryFor(item.tags)}
                              </span>
                              <span className="mt-1 block text-[12px] font-medium leading-snug text-white/65 transition-colors group-hover:text-text-primary">
                                {item.title}
                              </span>
                              <span className="mt-1 block font-mono text-[8px] uppercase tracking-[0.12em] text-white/25">
                                {formatBlogDateCompact(item.date)} · {item.readingMinutes} min
                              </span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="mt-3 text-[11px] leading-relaxed text-white/40">
                        More daily briefings are on the way. Follow the terminal for live market
                        intelligence.
                      </p>
                    )}
                  </div>

                  <a
                    href="/app"
                    className="group block rounded-xl border border-accent-primary/25 bg-accent-primary/[0.06] p-4 transition-colors hover:border-accent-primary/45 hover:bg-accent-primary/[0.1]"
                  >
                    <BookOpen size={16} className="text-accent-primary" strokeWidth={1.7} />
                    <span className="mt-2.5 block text-[9px] uppercase tracking-[0.16em] text-accent-primary">
                      Live market terminal
                    </span>
                    <span className="mt-1 flex items-center justify-between gap-2 text-[12px] font-semibold text-text-primary">
                      Open BlackVant
                      <ArrowUpRight
                        size={14}
                        className="text-accent-primary transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
                      />
                    </span>
                  </a>
                </div>
              </aside>
            </div>

            {/* Related — mobile */}
            {related.length > 0 && (
              <section className="border-t border-white/[0.07] py-10 lg:hidden">
                <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-accent-primary">
                  More briefings
                </p>
                <div className="mt-4 divide-y divide-white/[0.06]">
                  {related.map((item) => (
                    <a key={item.slug} href={postUrl(item)} className="group flex items-start justify-between gap-4 py-4">
                      <span>
                        <span className="text-[9px] uppercase tracking-[0.14em] text-white/30">
                          {categoryFor(item.tags)} · {formatBlogDateCompact(item.date)}
                        </span>
                        <span className="mt-1 block text-[14px] font-medium leading-snug text-white/70 transition-colors group-hover:text-text-primary">
                          {item.title}
                        </span>
                      </span>
                      <ChevronRight
                        size={16}
                        className="mt-1 shrink-0 text-white/20 transition-colors group-hover:text-accent-primary"
                      />
                    </a>
                  ))}
                </div>
              </section>
            )}
          </div>
        </main>

        <LandingFooter />
      </div>
    </MotionConfig>
  );
}

export default BlogPostPage;
