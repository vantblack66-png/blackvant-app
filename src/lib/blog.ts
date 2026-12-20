import type { BlogPostMeta } from '../types/blog';

/** Pemetaan singkatan kategori kepada Tajuk Tajuk yang seragam. */
const CATEGORY_MAP: Record<string, string> = {
  btc: 'Bitcoin',
  btcgold: 'Bitcoin & Gold',
  crypto: 'Crypto',
  gold: 'Gold',
  forex: 'Forex',
  macro: 'Macro',
  malaysia: 'Malaysia',
  education: 'Education',
  trading: 'Trading',
  altcoins: 'Altcoins',
  'market structure': 'Market Structure',
  'market news': 'Markets',
};

/** Label topik daripada tag pertama, dalam Tajuk Tajuk yang seragam. */
export function categoryFor(tags: string[]): string {
  const tag = tags[0]?.trim().toLowerCase();
  if (!tag) return 'Markets';

  // Kembalikan pemetaan langsung jika wujud.
  if (CATEGORY_MAP[tag]) return CATEGORY_MAP[tag];

  return tag
    .split(/[-\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

/** Buang ayat promosi generik daripada ringkasan artikel. */
export function stripPromoText(text: string): string {
  return text
    .replace(/Read our factual market snapshot and risk notes, then explore tools at blackvant\.space\./g, '')
    .replace(/Analyze \d+ markets with AI at blackvant\.space\./g, '')
    .replace(/explore tools at blackvant\.space/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** Tarikh editorial dalam UTC supaya tidak beralih sehari mengikut timezone. */
export function formatBlogDate(
  date: string,
  style: 'long' | 'short' = 'long',
): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;

  return new Intl.DateTimeFormat('en-US', {
    month: style === 'long' ? 'long' : 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

/** Label pendek untuk kad/masthead, contoh "24 Oct 2026". */
export function formatBlogDateCompact(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return date;

  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(parsed);
}

export function postUrl(post: Pick<BlogPostMeta, 'slug'>): string {
  return `/blog/${post.slug}`;
}

/** Susun artikel berkaitan: kongsi tag dahulu, kemudian tarikh terbaru. */
export function relatedPosts(
  current: BlogPostMeta,
  all: BlogPostMeta[],
  limit = 3,
): BlogPostMeta[] {
  return all
    .filter((post) => post.slug !== current.slug)
    .map((post) => ({
      post,
      score: post.tags.filter((tag) => current.tags.includes(tag)).length,
    }))
    .sort((a, b) => b.score - a.score || b.post.date.localeCompare(a.post.date))
    .slice(0, limit)
    .map((entry) => entry.post);
}
