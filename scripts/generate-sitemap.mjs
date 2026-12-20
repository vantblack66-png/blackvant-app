#!/usr/bin/env node
/**
 * Jana semula sitemap SEO daripada artikel sebenar dalam `public/blog/`.
 *
 * Sitemap manual senang basi apabila editorial menambah artikel baharu.
 * Skrip ini dijalankan sebelum `vite build` (lihat `prebuild` dalam
 * package.json) supaya senarai URL sentiasa sepadan dengan kandungan.
 *
 * Output:
 *   public/sitemap.xml       — halaman teras + semua artikel
 *   public/blog/sitemap.xml  — artikel sahaja
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const BLOG_DIR = path.join(ROOT, 'public', 'blog');
const ORIGIN = 'https://blackvant.space';
const TODAY = new Date().toISOString().slice(0, 10);

/** Halaman awam teras. `/blog` sengaja tiada kerana ia melencong ke `/`. */
const CORE_PAGES = [
  { path: '/', changefreq: 'daily', priority: '1.0' },
  { path: '/platform', changefreq: 'monthly', priority: '0.8', lastmod: '2026-10-24' },
  { path: '/about', changefreq: 'monthly', priority: '0.8' },
  { path: '/affiliate', changefreq: 'monthly', priority: '0.7' },
  { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
  { path: '/terms', changefreq: 'yearly', priority: '0.3' },
  { path: '/knowledge', changefreq: 'monthly', priority: '0.7', lastmod: '2026-12-20' },
  { path: '/editorial-policy', changefreq: 'monthly', priority: '0.7', lastmod: '2026-12-20' },
  { path: '/methodology/neural-market-engine', changefreq: 'monthly', priority: '0.7', lastmod: '2026-12-20' },
  { path: '/methodology/data-sources', changefreq: 'monthly', priority: '0.7', lastmod: '2026-12-20' },
  { path: '/markets/crypto', changefreq: 'weekly', priority: '0.8', lastmod: '2026-12-20' },
  { path: '/markets/gold', changefreq: 'weekly', priority: '0.8', lastmod: '2026-12-20' },
  { path: '/education/risk-management', changefreq: 'monthly', priority: '0.7', lastmod: '2026-12-20' },
];

function escapeXml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Sama seperti `slugify()` dalam vite-plugins/blogManifest.ts. */
function slugify(value) {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

function readPosts() {
  if (!fs.existsSync(BLOG_DIR)) return [];

  return fs
    .readdirSync(BLOG_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => {
      const source = fs.readFileSync(path.join(BLOG_DIR, entry.name), 'utf8');
      const dateMatch = source.match(/^date:\s*["']?(\d{4}-\d{2}-\d{2})["']?\s*$/m);
      const slugMatch = source.match(/^slug:\s*["']?([^"'\n]+)["']?\s*$/m);
      const titleMatch = source.match(/^title:\s*["']?(.+?)["']?\s*$/m);
      const rawSlug = (slugMatch?.[1] ?? '').trim();
      const fallback = entry.name.replace(/\.md$/i, '');

      return {
        // Selaras dengan `readBlogManifest`: slug frontmatter yang sah menang,
        // kemudian slugify(title), kemudian nama fail.
        slug: /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug)
          ? rawSlug
          : slugify(rawSlug || titleMatch?.[1] || fallback),
        date: dateMatch?.[1] ?? entry.name.slice(0, 10),
      };
    })
    .filter((post) => post.slug)
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

function urlEntry({ loc, lastmod, changefreq, priority }) {
  const lines = [`  <url>`, `    <loc>${escapeXml(loc)}</loc>`];
  if (lastmod) lines.push(`    <lastmod>${lastmod}</lastmod>`);
  if (changefreq) lines.push(`    <changefreq>${changefreq}</changefreq>`);
  if (priority) lines.push(`    <priority>${priority}</priority>`);
  lines.push(`  </url>`);
  return lines.join('\n');
}

function buildSitemap(entries) {
  return [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">`,
    ...entries.map(urlEntry),
    `</urlset>`,
    ``,
  ].join('\n');
}

const posts = readPosts();
const latestPostDate = posts[0]?.date ?? TODAY;

const coreEntries = CORE_PAGES.map((page) => ({
  loc: `${ORIGIN}${page.path}`,
  lastmod: page.path === '/' ? latestPostDate : page.lastmod,
  changefreq: page.changefreq,
  priority: page.priority,
}));

const postEntries = posts.map((post) => ({
  loc: `${ORIGIN}/blog/${post.slug}`,
  lastmod: post.date,
  changefreq: 'weekly',
  priority: '0.7',
}));

fs.writeFileSync(
  path.join(ROOT, 'public', 'sitemap.xml'),
  buildSitemap([...coreEntries, ...postEntries]),
  'utf8',
);
fs.writeFileSync(
  path.join(BLOG_DIR, 'sitemap.xml'),
  buildSitemap(postEntries),
  'utf8',
);

console.log(`[sitemap] ${coreEntries.length} halaman teras + ${postEntries.length} artikel.`);
