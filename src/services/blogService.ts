import { blogPosts } from 'virtual:blog-posts';
import type { BlogPostMeta } from '../types/blog';
import { stripFrontmatter } from '../lib/markdown';

const contentCache = new Map<string, string>();

/** Semua artikel, sudah disusun terbaru dahulu semasa build. */
export function getAllPosts(): BlogPostMeta[] {
  return blogPosts;
}

export function getPostBySlug(slug: string): BlogPostMeta | undefined {
  return blogPosts.find((post) => post.slug === slug);
}

/** Tag unik beserta kiraan, disusun mengikut kekerapan. */
export function getBlogTags(): Array<{ tag: string; count: number }> {
  const counts = new Map<string, number>();

  for (const post of blogPosts) {
    for (const tag of post.tags) {
      counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }

  return Array.from(counts, ([tag, count]) => ({ tag, count })).sort(
    (a, b) => b.count - a.count || a.tag.localeCompare(b.tag),
  );
}

/**
 * Ambil kandungan markdown daripada `/blog/<fail>.md`.
 *
 * Fail markdown berada dalam `public/blog/`, jadi ia dihidangkan terus oleh
 * hosting statik. Frontmatter dibuang kerana metadata sudah ada dalam manifest.
 */
export async function loadPostContent(post: BlogPostMeta): Promise<string> {
  const cached = contentCache.get(post.file);
  if (cached !== undefined) return cached;

  const base = import.meta.env.BASE_URL.replace(/\/+$/, '');
  const response = await fetch(`${base}/blog/${encodeURIComponent(post.file)}`, {
    headers: { Accept: 'text/markdown, text/plain;q=0.9' },
  });

  if (!response.ok) {
    throw new Error(`Unable to load article (${response.status})`);
  }

  const content = stripFrontmatter(await response.text());
  contentCache.set(post.file, content);
  return content;
}
