#!/usr/bin/env node
/**
 * Skrip prerendering (SSG-lite) untuk halaman awam BlackVant.
 *
 * Jana fail HTML statik untuk:
 *   - Halaman utama `/` (The Daily Signal)
 *   - Halaman `/about`
 *   - Halaman `/affiliate`
 *   - Setiap artikel blog `/blog/<slug>/`
 *
 * Fail ini ditulis ke `dist/` selepas `vite build`. Cloudflare Pages
 * menyediakan fail statik secara langsung sebelum fallback `_redirects`
 * ke `index.html`, jadi crawler melihat kandungan penuh dalam HTML awal
 * tanpa bergantung pada JavaScript klien.
 *
 * Dijalankan selepas `vite build` (lihat package.json build script).
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const PUBLIC_BLOG_DIR = path.join(PUBLIC, 'blog');
const DIST = path.join(ROOT, 'dist');
const DIST_BLOG_DIR = path.join(DIST, 'blog');
const ORIGIN = 'https://blackvant.space';
const SITE_NAME = 'BlackVant';
const SITE_EMAIL = 'support@blackvant.space';
const SITE_LOGO = ORIGIN + '/branding/logo-mark.png';
const OG_IMAGE = ORIGIN + '/og-image.png';

/** Pemetaan singkatan kategori kepada Tajuk Tajuk yang seragam. */
const CATEGORY_MAP = {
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

/* ── Utiliti HTML ──────────────────────────────────────────────────────── */

function escapeHtml(value) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/** Buang ayat promosi generik daripada ringkasan artikel. */
function stripPromoText(text) {
  return text
    .replace(/Read our factual market snapshot and risk notes, then explore tools at blackvant\.space\./g, '')
    .replace(/Analyze \d+ markets with AI at blackvant\.space\./g, '')
    .replace(/explore tools at blackvant\.space/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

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

function parseFrontmatter(source) {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const match = normalized.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);

  if (!match) {
    return { data: {}, body: normalized };
  }

  const data = {};
  const lines = match[1].split('\n');

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith('#')) continue;

    const pair = line.match(/^([A-Za-z0-9_-]+):[ \t]*(.*)$/);
    if (!pair) continue;

    const key = pair[1];
    const rawValue = pair[2].trim();

    if (!rawValue) {
      const items = [];
      while (index + 1 < lines.length && /^\s*-\s+/.test(lines[index + 1])) {
        index += 1;
        items.push(lines[index].replace(/^\s*-\s+/, '').trim());
      }
      data[key] = items;
      continue;
    }

    data[key] = rawValue.startsWith('[') && rawValue.endsWith(']')
      ? rawValue.slice(1, -1).split(',').map((i) => i.trim().replace(/^"|"$|^'|'$/g, ''))
      : rawValue.replace(/^"(.*)"$/, '$1').replace(/^'(.*)'$/, '$1');
  }

  return { data, body: normalized.slice(match[0].length) };
}

function asString(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function asTags(value) {
  const raw = Array.isArray(value) ? value : typeof value === 'string' ? [value] : [];
  return Array.from(
    new Set(
      raw
        .flatMap((item) => item.split(','))
        .map((item) => item.trim().toLowerCase())
        .filter(Boolean),
    ),
  );
}

/* ── Markdown → HTML ───────────────────────────────────────────────────── */

function renderInline(text) {
  let result = text;
  result = result.replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_match, alt, src) => {
    return '<img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '" loading="lazy" decoding="async">';
  });
  result = result.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)/g, (_match, label, href) => {
    const external = /^(https?:\/\/|mailto:)/i.test(href);
    const target = external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return '<a href="' + escapeHtml(href) + '"' + target + '>' + renderInline(label) + '</a>';
  });
  result = result.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  result = result.replace(/__([^_]+)__/g, '<strong>$1</strong>');
  result = result.replace(/\*([^*\n]+)\*/g, '<em>$1</em>');
  result = result.replace(/_(.+?)_/g, '<em>$1</em>');
  result = result.replace(/~~([^~]+)~~/g, '<del>$1</del>');
  result = result.replace(/`([^`]+)`/g, '<code>$1</code>');
  return result;
}

function markdownToHtml(body) {
  const lines = body.split('\n');
  const html = [];
  let index = 0;
  let inList = false;
  let listOrdered = false;
  let listItems = [];

  function flushList() {
    if (listItems.length > 0) {
      const tag = listOrdered ? 'ol' : 'ul';
      html.push('<' + tag + '>');
      for (const item of listItems) {
        html.push('<li>' + renderInline(item) + '</li>');
      }
      html.push('</' + tag + '>');
      listItems = [];
    }
    inList = false;
  }

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (/^ {0,3}(```|~~~)/.test(line)) {
      flushList();
      const language = line.trim().replace(/^(```|~~~)/, '').trim();
      const code = [];
      index += 1;
      while (index < lines.length && !/^ {0,3}(```|~~~)[ \t]*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }
      if (index < lines.length) index += 1;
      html.push('<pre><code class="language-' + escapeHtml(language) + '">' + escapeHtml(code.join('\n')) + '</code></pre>');
      continue;
    }

    const headingMatch = line.match(/^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/);
    if (headingMatch) {
      flushList();
      const level = headingMatch[1].length;
      const text = renderInline(headingMatch[2].trim());
      const id = slugify(headingMatch[2].trim());
      html.push('<h' + level + ' id="' + escapeHtml(id) + '">' + text + '</h' + level + '>');
      index += 1;
      continue;
    }

    if (/^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line)) {
      flushList();
      html.push('<hr>');
      index += 1;
      continue;
    }

    if (/^ {0,3}>/.test(line)) {
      flushList();
      const quote = [];
      while (index < lines.length && /^ {0,3}>/.test(lines[index])) {
        quote.push(lines[index].replace(/^ {0,3}>[ \t]?/, ''));
        index += 1;
      }
      html.push('<blockquote>' + renderInline(quote.join(' ')) + '</blockquote>');
      continue;
    }

    const orderedMatch = line.match(/^ {0,3}\d+[.)][ \t]+(.+)$/);
    if (orderedMatch) {
      if (!inList || !listOrdered) {
        flushList();
        inList = true;
        listOrdered = true;
      }
      listItems.push(orderedMatch[1].trim());
      index += 1;
      continue;
    }

    const unorderedMatch = line.match(/^ {0,3}[-*+][ \t]+(.+)$/);
    if (unorderedMatch) {
      if (!inList || listOrdered) {
        flushList();
        inList = true;
        listOrdered = false;
      }
      listItems.push(unorderedMatch[1].trim());
      index += 1;
      continue;
    }

    const imageMatch = line.match(/^ {0,3}!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)[ \t]*$/);
    if (imageMatch) {
      flushList();
      const alt = imageMatch[1];
      const src = imageMatch[2];
      html.push('<figure><img src="' + escapeHtml(src) + '" alt="' + escapeHtml(alt) + '" loading="lazy" decoding="async"><figcaption>' + escapeHtml(alt) + '</figcaption></figure>');
      index += 1;
      continue;
    }

    const paragraph = [];
    while (index < lines.length && lines[index].trim() && !/^ {0,3}(#{1,6}|[-*_])(?:[ \t]*\1){2,}|^ {0,3}>|^ {0,3}[-*+]|^ {0,3}\d+[.)]|^ {0,3}(```|~~~)|^ {0,3}!\[/.test(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }

    flushList();
    if (paragraph.length > 0) {
      html.push('<p>' + renderInline(paragraph.join(' ')) + '</p>');
    } else {
      index += 1;
    }
  }

  flushList();
  return html.join('\n');
}

/* ── Baca manifest artikel ─────────────────────────────────────────────── */

function readPosts() {
  if (!fs.existsSync(PUBLIC_BLOG_DIR)) return [];

  return fs
    .readdirSync(PUBLIC_BLOG_DIR, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .filter((entry) => entry.name !== 'sitemap.xml')
    .map((entry) => {
      const source = fs.readFileSync(path.join(PUBLIC_BLOG_DIR, entry.name), 'utf8');
      const { data, body } = parseFrontmatter(source);
      const fileDateMatch = entry.name.match(/^(\d{4}-\d{2}-\d{2})/);
      const frontmatterDate = asString(data.date);
      const date = /^\d{4}-\d{2}-\d{2}$/.test(frontmatterDate)
        ? frontmatterDate
        : (fileDateMatch ? fileDateMatch[1] : '1970-01-01');

      const title =
        asString(data.title) || entry.name.replace(/\.md$/i, '').replace(/[-_]/g, ' ');
      const rawSlug = asString(data.slug);
      const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug)
        ? rawSlug
        : slugify(rawSlug || title || entry.name.replace(/\.md$/i, ''));

      const description = stripPromoText(asString(data.description) || title);
      const keyTakeawaysRaw = asString(data.keyTakeaways);
      const tags = asTags(data.tags);
      let category = 'Markets';
      if (tags[0]) {
        const tagLower = tags[0].toLowerCase();
        category = CATEGORY_MAP[tagLower] || tags[0]
          .split(/[-\s]+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(' ');
      }
      const keyTakeaways = keyTakeawaysRaw
        ? keyTakeawaysRaw.split(/[,\n]/).map((i) => i.trim()).filter(Boolean)
        : [];

      const sourcesRaw = asString(data.sources);
      const sources = sourcesRaw
        ? sourcesRaw.split(/[,\n]/).map((item) => {
            const colon = item.indexOf(':');
            if (colon === -1) return { name: item.trim(), url: '' };
            return { name: item.slice(0, colon).trim(), url: item.slice(colon + 1).trim() };
          }).filter((s) => s.url)
        : [];

      return {
        slug: slug,
        file: entry.name,
        title: title,
        description: description,
        date: date,
        tags: tags,
        category: category,
        author: asString(data.author) || 'BlackVant Research',
        keyTakeaways: keyTakeaways,
        sources: sources,
        body: body,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

/* ── Template HTML kepala & kaki ───────────────────────────────────────── */

function headTags(opts) {
  const title = opts.title;
  const description = opts.description;
  const path = opts.path;
  const type = opts.type || 'website';
  const publishedTime = opts.publishedTime;
  const jsonLd = opts.jsonLd;

  const url = ORIGIN + path;
  const jsonLdScript = jsonLd
    ? '<script id="bv-jsonld" type="application/ld+json">' + escapeHtml(JSON.stringify(jsonLd)) + '</script>'
    : '';

  const articleMeta = (type === 'article' && publishedTime)
    ? '<meta property="article:published_time" content="' + escapeHtml(publishedTime) + '">\n<meta property="article:modified_time" content="' + escapeHtml(publishedTime) + '">'
    : '';

  return '<!doctype html>\n<html lang="en" class="dark">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />\n\n  <link rel="icon" href="/favicon.ico?v=3" sizes="any">\n  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png?v=3">\n  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png?v=3">\n  <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48x48.png?v=3">\n  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png?v=3">\n  <link rel="manifest" href="/site.webmanifest">\n  <meta name="theme-color" content="#07070A">\n  <meta name="color-scheme" content="dark light">\n\n  <title>' + escapeHtml(title) + '</title>\n  <meta name="description" content="' + escapeHtml(description) + '" />\n  <meta name="robots" content="index, follow" />\n  <link rel="canonical" href="' + escapeHtml(url) + '" />\n\n  <meta property="og:type" content="' + type + '" />\n  <meta property="og:site_name" content="' + SITE_NAME + '" />\n  <meta property="og:title" content="' + escapeHtml(title) + '" />\n  <meta property="og:description" content="' + escapeHtml(description) + '" />\n  <meta property="og:url" content="' + escapeHtml(url) + '" />\n  <meta property="og:image" content="' + OG_IMAGE + '" />\n  <meta property="og:image:alt" content="' + escapeHtml(title) + '" />\n  <meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />\n  <meta property="og:locale" content="en_US" />\n\n  <meta name="twitter:card" content="summary_large_image" />\n  <meta name="twitter:title" content="' + escapeHtml(title) + '" />\n  <meta name="twitter:description" content="' + escapeHtml(description) + '" />\n  <meta name="twitter:image" content="' + OG_IMAGE + '" />\n\n  ' + articleMeta + '\n  ' + jsonLdScript + '\n\n  <link rel="preconnect" href="https://fonts.googleapis.com">\n  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Orbitron:wght@500;600;700;800&display=swap" rel="stylesheet">\n\n  <style>\n    :root { color-scheme: dark; }\n    html, body { margin: 0; min-height: 100%; background: #07070A; color: #F5F5F7; font-family: Inter, system-ui, -apple-system, sans-serif; }\n    a { color: #FFB800; text-decoration: underline; }\n    a:hover { color: #F5F5F7; }\n    h1 { font-size: 2.5rem; font-weight: 600; line-height: 1.1; margin: 1.5rem 0 1rem; }\n    h2 { font-size: 1.875rem; font-weight: 600; line-height: 1.25; margin: 1.5rem 0 1rem; border-top: 1px solid rgba(255,255,255,0.09); padding-top: 1rem; }\n    h3 { font-size: 1.25rem; font-weight: 600; margin: 1.25rem 0 0.75rem; }\n    p { line-height: 1.75; margin: 1rem 0; color: rgba(245,245,247,0.75); }\n    ul, ol { margin: 1rem 0 1rem 1.5rem; }\n    li { margin: 0.5rem 0; }\n    blockquote { border-left: 2px solid rgba(255,184,0,0.7); background: rgba(255,184,0,0.045); padding: 1rem 1.5rem; font-style: italic; margin: 1.5rem 0; }\n    code { background: rgba(255,255,255,0.06); padding: 0.2rem 0.4rem; border-radius: 4px; font-family: ui-monospace, monospace; font-size: 0.9em; }\n    pre { background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 1rem; overflow-x: auto; }\n    pre code { background: none; padding: 0; font-size: 0.85rem; font-family: ui-monospace, monospace; }\n    img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); margin: 1rem 0; }\n    figure { margin: 1.5rem 0; }\n    figcaption { font-size: 0.8rem; color: rgba(245,245,247,0.4); margin-top: 0.5rem; }\n    hr { border: none; border-top: 1px solid rgba(255,255,255,0.09); margin: 2rem 0; }\n    .container { max-width: 72rem; margin: 0 auto; padding: 0 1.25rem; }\n    .nav { display: flex; align-items: center; justify-content: space-between; padding: 1rem 1.25rem; border-bottom: 1px solid rgba(255,255,255,0.08); position: sticky; top: 0; background: rgba(7,7,10,0.85); backdrop-filter: blur(12px); z-index: 50; }\n    .nav .logo { display: flex; align-items: center; gap: 0.5rem; font-weight: 700; font-size: 0.85rem; letter-spacing: 0.18em; text-decoration: none; color: #F5F5F7; }\n    .nav .logo span:first-child { color: #F5F5F7; }\n    .nav .logo span:last-child { color: #FFB800; }\n    .nav-links { display: flex; gap: 1rem; list-style: none; margin: 0; padding: 0; }\n    .nav-links li a { text-decoration: none; color: rgba(245,245,247,0.55); font-size: 0.85rem; padding: 0.5rem 1rem; border-radius: 999px; }\n    .nav-links li a:hover { color: #F5F5F7; background: rgba(255,255,255,0.04); }\n    .skip-link { position: absolute; left: -9999px; }\n    .key-takeaways { border: 1px solid rgba(255,255,255,0.09); background: rgba(255,255,255,0.025); border-radius: 8px; padding: 1.5rem 2rem; margin: 2rem 0; }\n    .key-takeaways h2 { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: #FFB800; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.5rem; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem; }\n    .key-takeaways ol { margin: 0; padding-left: 0; list-style: none; }\n    .key-takeaways li { display: flex; gap: 0.75rem; margin: 0.75rem 0; }\n    .key-takeaways li span { flex-shrink: 0; background: #FFB800; color: #07070A; font-weight: 700; font-size: 0.7rem; padding: 0.125rem 0.5rem; border-radius: 999px; }\n    .key-takeaways li p { margin: 0; color: rgba(245,245,247,0.7); }\n    .author-methodology { border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.02); border-radius: 8px; padding: 1.5rem 2rem; margin: 3rem 0; }\n    .author-methodology h2 { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: #FFB800; border-bottom: 1px solid rgba(255,255,255,0.08); padding-bottom: 0.5rem; margin-bottom: 1.5rem; display: flex; align-items: center; gap: 0.5rem; }\n    .author-methodology .meta-row { display: flex; flex-direction: column; gap: 0.75rem; margin-bottom: 1.5rem; }\n    .author-methodology .meta-row .label { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; color: rgba(245,245,247,0.35); }\n    .author-methodology .meta-row .value { color: rgba(245,245,247,0.65); font-size: 0.85rem; }\n    .author-methodology .sources h3 { font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: rgba(245,245,247,0.4); margin: 0 0 0.75rem 0; }\n    .author-methodology .sources ul { list-style: none; padding: 0; margin: 0; }\n    .author-methodology .sources li { margin: 0.5rem 0; font-size: 0.85rem; color: rgba(245,245,247,0.55); }\n    .author-methodology .sources a { color: #FFB800; text-decoration: underline; }\n    .author-methodology .disclaimer { border: 1px solid rgba(255,184,0,0.25); background: rgba(255,184,0,0.05); border-radius: 6px; padding: 1rem; margin-top: 1.5rem; }\n    .author-methodology .disclaimer h4 { font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.18em; color: #FFB800; margin: 0 0 0.5rem 0; display: flex; align-items: center; gap: 0.5rem; }\n    .author-methodology .disclaimer p { font-size: 0.8rem; color: rgba(245,245,247,0.5); line-height: 1.6; margin: 0; }\n    .back-link { margin-top: 2rem; display: inline-block; font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.16em; color: rgba(245,245,247,0.45); text-decoration: none; }\n    .back-link:hover { color: #FFB800; }\n    .article-content { line-height: 1.75; color: rgba(245,245,247,0.75); }\n    .article-content h1 { font-size: 2.5rem; }\n    .article-content h2 { font-size: 1.875rem; border-top: 1px solid rgba(255,255,255,0.09); padding-top: 1rem; margin-top: 2rem; }\n    .article-content h3 { font-size: 1.25rem; margin-top: 1.5rem; }\n    .article-content p { margin: 1rem 0; }\n    .article-content ul, .article-content ol { margin: 1rem 0 1rem 1.5rem; }\n    .article-content blockquote { border-left: 2px solid rgba(255,184,0,0.7); background: rgba(255,184,0,0.045); padding: 1rem 1.5rem; font-style: italic; margin: 1.5rem 0; }\n    .article-content pre { background: rgba(255,255,255,0.02); border: 1px solid rgba(255,255,255,0.1); border-radius: 8px; padding: 1rem; overflow-x: auto; margin: 1.5rem 0; }\n    .article-content pre code { background: none; padding: 0; font-size: 0.85rem; font-family: ui-monospace, monospace; }\n    .article-content img { max-width: 100%; height: auto; border-radius: 8px; border: 1px solid rgba(255,255,255,0.1); margin: 1rem 0; }\n    .article-content figure { margin: 1.5rem 0; }\n    .article-content figcaption { font-size: 0.8rem; color: rgba(245,245,247,0.4); margin-top: 0.5rem; }\n    .article-content hr { border: none; border-top: 1px solid rgba(255,255,255,0.09); margin: 2rem 0; }\n  </style>\n</head>\n<body>\n  <a href="#content" class="skip-link">Skip to content</a>\n\n  <nav class="nav">\n    <div class="container">\n      <a href="/" class="logo">\n        <span>BLACK</span><span>VANT</span>\n      </a>\n      <ul class="nav-links">\n        <li><a href="/">The Daily Signal</a></li>\n        <li><a href="/platform">Platform</a></li>\n        <li><a href="/about">About</a></li>\n        <li><a href="/affiliate">Affiliate</a></li>\n      </ul>\n    </div>\n  </nav>\n\n  <div class="container" id="content">\n';
}

function footerTags() {
  const year = new Date().getFullYear();
  return '\n  </div>\n\n  <footer style="border-top: 1px solid rgba(255,255,255,0.06); padding: 3rem 1.25rem; margin-top: 3rem;">\n    <div class="container">\n      <p style="font-size: 0.75rem; color: rgba(245,245,247,0.5); line-height: 1.6; margin-bottom: 1.5rem; max-width: 48rem;">\n        <strong>Financial Disclaimer:</strong> This briefing is market commentary and educational content, not financial advice. BlackVant and its analysts are not licensed financial advisors. Trading crypto, gold, and forex involves substantial risk of loss. Always consult a qualified financial professional before making investment decisions.\n      </p>\n      <div style="display: flex; flex-wrap: wrap; gap: 1rem; font-size: 0.75rem; color: rgba(245,245,247,0.35);">\n        <a href="/privacy" style="color: rgba(245,245,247,0.5); text-decoration: none;">Privacy</a>\n        <a href="/terms" style="color: rgba(245,245,247,0.5); text-decoration: none;">Terms</a>\n        <a href="mailto:' + SITE_EMAIL + '" style="color: rgba(245,245,247,0.5); text-decoration: none;">Contact</a>\n        <span>© ' + year + ' ' + SITE_NAME + '. All rights reserved.</span>\n      </div>\n    </div>\n  </footer>\n</body>\n</html>\n';
}

/* ── Nav yang dipaparkan di atas kandungan (bukan overlay loading) ─────── */

function navHtml() {
  return '\n  <nav class="nav">\n    <div class="container">\n      <a href="/" class="logo">\n        <span>BLACK</span><span>VANT</span>\n      </a>\n      <ul class="nav-links">\n        <li><a href="/">The Daily Signal</a></li>\n        <li><a href="/platform">Platform</a></li>\n        <li><a href="/about">About</a></li>\n        <li><a href="/affiliate">Affiliate</a></li>\n      </ul>\n    </div>\n  </nav>\n';
}

/* ── Halaman utama (/) ─────────────────────────────────────────────────── */

function renderHomepage(posts) {
  const featured = posts[0];
  const latest = posts.slice(1, 6);

  const organizationJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: SITE_NAME,
    url: ORIGIN,
    logo: {
      '@type': 'ImageObject',
      url: SITE_LOGO,
    },
    email: SITE_EMAIL,
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'customer support',
      email: SITE_EMAIL,
      availableLanguage: ['en', 'ms'],
    },
  };

  const head = headTags({
    title: 'The Daily Signal — Crypto, Gold & Macro Briefings | BlackVant',
    description: 'BlackVant Daily Signal - AI-powered market news. Daily crypto, gold and macro briefings with verified price context and risk-first analysis.',
    path: '/',
    type: 'website',
    jsonLd: organizationJsonLd,
  });

  const featuredHtml = featured
    ? '\n    <article style="margin: 2rem 0;">\n      <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 1rem;">\n        <span style="background: #FFB800; color: #07070A; font-weight: 700; font-size: 0.7rem; padding: 0.125rem 0.5rem; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.18em;">Lead story</span>\n        <span style="border: 1px solid rgba(255,184,0,0.25); background: rgba(255,184,0,0.08); color: #FFB800; font-weight: 600; font-size: 0.7rem; padding: 0.125rem 0.5rem; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.18em;">' + escapeHtml(featured.category) + '</span>\n        <span style="font-family: ui-monospace, monospace; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.16em; color: rgba(245,245,247,0.3);">' + escapeHtml(featured.date) + '</span>\n      </div>\n      <h1><a href="/blog/' + escapeHtml(featured.slug) + '/" style="color: #F5F5F7; text-decoration: none;">' + escapeHtml(featured.title) + '</a></h1>\n      <p>' + escapeHtml(featured.description) + '</p>\n      <div style="display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; margin-top: 1.5rem; font-size: 0.75rem; color: rgba(245,245,247,0.4); text-transform: uppercase; letter-spacing: 0.14em;">\n        <span>' + featured.author + '</span>\n        <span>·</span>\n        <time>' + escapeHtml(featured.date) + '</time>\n        <span>·</span>\n        <span>' + (featured.readingMinutes || 5) + ' min read</span>\n      </div>\n      <a href="/blog/' + escapeHtml(featured.slug) + '/" style="display: inline-block; margin-top: 1rem; font-size: 0.8rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.18em; color: #FFB800; text-decoration: none;">Read briefing →</a>\n    </article>\n'
    : '<p>No briefings available.</p>';

  const latestHtml = latest.map(function(post) {
    return '\n    <div style="border: 1px solid rgba(255,255,255,0.08); background: rgba(255,255,255,0.08); border-radius: 8px; padding: 1.25rem; margin-bottom: 1rem;">\n      <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 0.5rem;">\n        <span style="border: 1px solid rgba(255,184,0,0.25); background: rgba(255,184,0,0.08); color: #FFB800; font-weight: 600; font-size: 0.7rem; padding: 0.125rem 0.5rem; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.18em;">' + escapeHtml(post.category) + '</span>\n        <span style="font-family: ui-monospace, monospace; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.12em; color: rgba(245,245,247,0.25);">' + escapeHtml(post.date) + '</span>\n      </div>\n      <h3 style="margin: 0.5rem 0 0.25rem 0;"><a href="/blog/' + escapeHtml(post.slug) + '/" style="color: #F5F5F7; text-decoration: none;">' + escapeHtml(post.title) + '</a></h3>\n      <p style="font-size: 0.85rem; color: rgba(245,245,247,0.45); margin: 0;">' + escapeHtml(post.description) + '</p>\n    </div>\n';
  }).join('');

  const body = navHtml() + '\n  <div class="container" id="content">\n    <header style="border-bottom: 1px solid rgba(255,255,255,0.07); padding: 2rem 0 1rem; margin-bottom: 2rem;">\n      <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 1rem; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.22em; color: rgba(245,245,247,0.4);">\n        <span style="color: #FFB800;">The Daily Signal</span>\n        <span>·</span>\n        <span style="color: #FFB800;">BlackVant Research</span>\n        <span>·</span>\n        <span>Updated ' + escapeHtml(posts[0] ? posts[0].date : new Date().toISOString().slice(0, 10)) + '</span>\n      </div>\n      <h1 style="font-size: 3rem; line-height: 0.94;">Markets,<br><span style="color: #FFB800;">decoded.</span></h1>\n      <p style="max-width: 48rem; font-size: 1rem; color: rgba(245,245,247,0.55); line-height: 1.75;">Crypto, gold and macro briefings written for traders who want context before conviction. No hype — just the numbers, the narrative and the risk.</p>\n    </header>\n\n    <section id="stories" style="border-bottom: 1px solid rgba(255,255,255,0.07);">\n      ' + featuredHtml + '\n    </section>\n\n    ' + (latest.length > 0 ? '\n    <section style="border-bottom: 1px solid rgba(255,255,255,0.07);">\n      <div style="display: flex; justify-content: space-between; align-items: end; margin-bottom: 1.5rem; padding-bottom: 0.75rem; border-bottom: 1px solid rgba(255,255,255,0.08);">\n        <div>\n          <p style="display: flex; align-items: center; gap: 0.5rem; font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.22em; color: #FFB800;">\n            <span style="display: inline-block; width: 0.25rem; height: 0.25rem; background: #FFB800; border-radius: 50%;"></span>\n            The archive\n          </p>\n          <h2 style="margin: 0.25rem 0 0 0; font-size: 1.5rem; font-weight: 600;">More briefings</h2>\n        </div>\n      </div>\n      <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.5rem;">\n        ' + latestHtml + '\n      </div>\n    </section>\n    ' : '') + '\n\n    <section style="margin: 3rem 0; padding: 1.5rem; border-radius: 12px; border: 1px solid rgba(255,184,0,0.2); background: linear-gradient(115deg, rgba(255,184,0,0.09), rgba(255,184,0,0.015) 42%, rgba(7,7,10,0.4));">\n      <div style="display: flex; flex-direction: column; gap: 1rem;">\n        <p style="font-size: 0.75rem; font-weight: 600; text-transform: uppercase; letter-spacing: 0.22em; color: #FFB800; margin: 0;">From briefing to execution</p>\n        <h2 style="font-size: 1.5rem; font-weight: 600; line-height: 1.25; margin: 0.25rem 0 0.5rem;">Read the market. Then watch it move.</h2>\n        <p style="font-size: 0.85rem; color: rgba(245,245,247,0.5); line-height: 1.6; margin: 0;">BlackVant pairs editorial context with a live intelligence terminal for crypto, gold and silver.</p>\n        <a href="/app" style="display: inline-block; margin-top: 1rem; padding: 0.75rem 1.5rem; background: #FFB800; color: #07070A; font-weight: 600; font-size: 0.8rem; border-radius: 999px; text-decoration: none;">Open the terminal →</a>\n      </div>\n    </section>\n  ' + footerTags();

  return head + body;
}

/* ── Halaman About (/about) ────────────────────────────────────────────── */

function renderAboutPage() {
  const head = headTags({
    title: 'About BlackVant — Independent Market Intelligence',
    description: 'BlackVant is an independent AI-powered market analysis platform for crypto, gold, and macro traders. Verified data, risk-first analysis, no hype.',
    path: '/about',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1.5rem;">About BlackVant</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        BlackVant is an independent market intelligence platform that provides AI-powered briefings\n        for crypto, gold, and macro traders. Our editorial process separates observation from\n        interpretation, and every briefing ends with risk — never a promise.\n      </p>\n      <p style="max-width: 48rem; font-size: 1rem; color: rgba(245,245,247,0.65); line-height: 1.75; margin-top: 1rem;">\n        We publish daily market briefings covering Bitcoin, gold, oil, forex, and central bank policy.\n        Data is sourced from verified references including TradingView, Binance, LBMA, and Federal Reserve.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> This content is market commentary and educational material, not financial advice. Trading involves substantial risk of loss.</p>\n      </div>\n      <section style="margin-top: 2rem;">\n        <h3 style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: #FFB800; margin: 0 0 1rem 0;">Data &amp; Editorial Standards</h3>\n        <p style="font-size: 0.85rem; color: rgba(245,245,247,0.65); line-height: 1.7; margin: 0 0 0.75rem 0;">Market data is sourced from verified spot feeds and public exchanges. ETF flow data comes from official fund filings. Central bank schedules are taken from published policy calendars. All briefings separate observation from interpretation, and every briefing ends with risk — never a promise.</p>\n      </section>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Affiliate (/affiliate) ────────────────────────────────────── */

function renderAffiliatePage() {
  const head = headTags({
    title: 'BlackVant Affiliate Programme',
    description: 'Join the BlackVant affiliate programme. Earn commissions by referring traders to our AI-powered market intelligence platform.',
    path: '/affiliate',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1.5rem;">BlackVant Affiliate Programme</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        Earn commissions by referring traders to BlackVant — the AI-powered market intelligence\n        platform for crypto, gold, and macro traders.\n      </p>\n      <p style="max-width: 48rem; font-size: 1rem; color: rgba(245,245,247,0.65); line-height: 1.75; margin-top: 1rem;">\n        Our affiliate programme rewards partners who help traders discover verified market analysis.\n        Get your unique referral link and start earning today.\n      </p>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Knowledge Centre (/knowledge) ─────────────────────────────── */

function renderKnowledgePage() {
  const head = headTags({
    title: 'Knowledge Centre — AI Market Intelligence Explained | BlackVant',
    description:
      'What is AI market intelligence? How does the Neural Market Engine work? Answers to common questions about BlackVant market intelligence, risk, and methodology.',
    path: '/knowledge',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Knowledge Centre</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        Direct answers about BLACKVANT, AI market intelligence, risk management and methodology.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> BlackVant provides market intelligence software and educational content, not investment advice. Trading involves substantial risk of loss.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Editorial Policy (/editorial-policy) ────────────────────── */

function renderEditorialPolicyPage() {
  const head = headTags({
    title: 'Editorial Policy — BlackVant Research Standards | BlackVant',
    description:
      'BlackVant editorial mission, research standards, source selection, data verification, AI usage disclosure, corrections policy and risk disclaimer.',
    path: '/editorial-policy',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Editorial Policy</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        How BLACKVANT research is produced, verified and corrected.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> BlackVant is not a financial adviser. Trading crypto, gold, and forex involves substantial risk of loss.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Neural Market Engine (/methodology/neural-market-engine) ── */

function renderNeuralMarketEnginePage() {
  const head = headTags({
    title: 'Neural Market Engine — AI Market Analysis Methodology | BlackVant',
    description:
      'How the BLACKVANT Neural Market Engine works: explainable AI market analysis, price action scoring, liquidity, volatility and sentiment interpretation.',
    path: '/methodology/neural-market-engine',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Neural Market Engine</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        How BLACKVANT turns market data into explainable intelligence.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> Outputs are probabilistic, not guaranteed predictions. AI commentary is analysis, not financial advice.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Data Sources (/methodology/data-sources) ────────────────── */

function renderDataSourcesPage() {
  const head = headTags({
    title: 'Data Sources — BlackVant Market Data Transparency | BlackVant',
    description:
      'Where BLACKVANT market data comes from: Binance, gold-api.com, public exchanges and official publications.',
    path: '/methodology/data-sources',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Market Data Sources</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        Transparency about where BLACKVANT market data originates.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> Market data comes from public third-party feeds and may be delayed. You are solely responsible for your trading decisions.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Crypto Markets (/markets/crypto) ────────────────────────── */

function renderCryptoMarketsPage() {
  const head = headTags({
    title: 'Cryptocurrency Market Intelligence — Bitcoin, Ethereum & ETF Flows | BlackVant',
    description:
      'BlackVant cryptocurrency market intelligence: Bitcoin, Ethereum, ETF flow analysis, market structure and liquidity research.',
    path: '/markets/crypto',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Cryptocurrency Market Intelligence</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        Bitcoin, Ethereum, ETF flow analysis, on-chain metrics and market structure research.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> Crypto trading involves substantial risk of loss. Not financial advice.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Gold Markets (/markets/gold) ────────────────────────────── */

function renderGoldMarketsPage() {
  const head = headTags({
    title: 'Gold Market Intelligence — XAUUSD, Real Yields & Central Bank Demand | BlackVant',
    description:
      'BlackVant precious metals market intelligence: gold price analysis, XAUUSD, silver XAG/USD, real yields and central bank gold demand.',
    path: '/markets/gold',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Gold & Silver Market Intelligence</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        XAU/USD and XAG/USD analysis, real yields, US dollar relationships, central bank gold demand.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> Precious metals trading involves substantial risk of loss. Not financial advice.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman Risk Management (/education/risk-management) ────────────── */

function renderRiskManagementPage() {
  const head = headTags({
    title: 'Trading Risk Management — Position Sizing & Portfolio Risk | BlackVant',
    description:
      'BlackVant trading risk education: position sizing strategy, portfolio risk management, volatility analysis and stop placement.',
    path: '/education/risk-management',
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 1rem;">Risk Management</h1>\n      <p style="max-width: 48rem; font-size: 1.1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">\n        Position sizing, stop placement, portfolio heat, correlation and volatility analysis.\n      </p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Risk Disclosure:</strong> Trading involves substantial risk of loss, including loss of capital. Past performance is not a guarantee of future results.</p>\n      </div>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman undang-undang (/privacy, /terms) ──────────────────────────── */

function renderLegalPage(kind) {
  const doc = kind === 'privacy'
    ? {
        title: 'Privacy Policy — BlackVant',
        description: 'How BlackVant collects, uses and protects your account data.',
        path: '/privacy',
        heading: 'Privacy Policy',
        updated: 'Last updated: 19 October 2026',
        intro: 'BlackVant ("we", "us") provides a market analysis dashboard for gold, silver and crypto. This policy explains what we collect, why, and the choices you have.',
        contact: 'support@blackvant.space',
      }
    : {
        title: 'Terms of Service — BlackVant',
        description: 'The terms that apply when you use the BlackVant market analysis dashboard.',
        path: '/terms',
        heading: 'Terms of Service',
        updated: 'Last updated: 19 October 2026',
        intro: 'By creating a BlackVant account you agree to these terms. If you do not agree, please do not use the service.',
        contact: 'support@blackvant.space',
      };

  const head = headTags({
    title: doc.title,
    description: doc.description,
    path: doc.path,
    type: 'website',
  });

  const body = '\n    <section style="padding: 3rem 0;">\n      <h1 style="font-size: 2.5rem; font-weight: 600; margin-bottom: 0.5rem;">' + doc.heading + '</h1>\n      <p style="font-size: 0.8rem; text-transform: uppercase; letter-spacing: 0.14em; color: rgba(245,245,247,0.5); margin-bottom: 2rem;">' + doc.updated + '</p>\n      <p style="max-width: 48rem; font-size: 1rem; color: rgba(245,245,247,0.75); line-height: 1.75;">' + doc.intro + '</p>\n      <div style="margin-top: 2rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <p style="font-size: 0.8rem; color: rgba(245,245,247,0.5); margin: 0;"><strong>Financial Disclaimer:</strong> BlackVant is not a financial adviser. Trading crypto, gold, and forex involves substantial risk of loss. Always consult a qualified financial professional before making investment decisions.</p>\n      </div>\n      <p style="margin-top: 2rem; font-size: 0.85rem; color: rgba(245,245,247,0.5); max-width: 48rem;">Questions about this document: <a href="mailto:' + doc.contact + '" style="color: #FFB800; text-decoration: underline;">' + doc.contact + '</a>.</p>\n      <a href="/" class="back-link" style="display: inline-block; margin-top: 2rem;">← Back to The Daily Signal</a>\n    </section>\n  ' + footerTags();

  return head + navHtml() + '\n  <div class="container" id="content">\n' + body;
}

/* ── Halaman artikel (/blog/<slug>/) ───────────────────────────────────── */

function renderArticle(post) {
  const articleUrl = ORIGIN + '/blog/' + post.slug + '/';
  const bodyWithoutPromo = stripPromoText(post.body);
  const contentHtml = markdownToHtml(bodyWithoutPromo);

  const keyTakeawaysHtml = post.keyTakeaways.length > 0
    ? '\n    <section class="key-takeaways">\n      <h2>Key Takeaways</h2>\n      <ol>\n        ' + post.keyTakeaways.map(function(pt, i) {
      return '<li><span>' + (i + 1) + '</span><p>' + escapeHtml(pt) + '</p></li>';
    }).join('') + '\n      </ol>\n    </section>\n    '
    : '';

  const newsArticleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: post.title,
    description: post.description,
    datePublished: post.date + 'T00:00:00Z',
    dateModified: post.date + 'T00:00:00Z',
    mainEntityOfPage: articleUrl,
    author: {
      '@type': 'Organization',
      name: post.author,
      url: ORIGIN,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE_NAME,
      url: ORIGIN,
      logo: {
        '@type': 'ImageObject',
        url: SITE_LOGO,
      },
    },
    articleSection: post.category,
    keywords: post.tags.join(', '),
    image: [OG_IMAGE],
  };

  const sourcesHtml = post.sources.length > 0
    ? '\n    <div style="margin-bottom: 1.5rem;">\n      <h3 style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: rgba(245,245,247,0.4); margin: 0 0 0.75rem 0;">Data Sources</h3>\n      <ul>\n        ' + post.sources.map(function(s) {
      return '<li><a href="' + escapeHtml(s.url) + '">' + escapeHtml(s.name) + '</a></li>';
    }).join('') + '\n      </ul>\n    </div>\n    '
    : '';

  const authorMethodologyHtml = '\n    <section class="author-methodology">\n      <h2>Author &amp; Data Methodology</h2>\n      <div class="meta-row">\n        <div style="display: flex; align-items: start; gap: 0.75rem;">\n          <span style="flex-shrink: 0; background: rgba(255,184,0,0.10); color: #FFB800; font-weight: 700; font-size: 0.7rem; padding: 0.125rem 0.5rem; border-radius: 999px; text-transform: uppercase; letter-spacing: 0.16em;">Analyst</span>\n          <p style="margin: 0; color: rgba(245,245,247,0.65); font-size: 0.85rem;">' + escapeHtml(post.author) + '</p>\n        </div>\n        <div style="display: flex; align-items: center; gap: 0.25rem; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.14em; color: rgba(245,245,247,0.35);">\n          <span>Last updated</span>\n          <span>·</span>\n          <time>' + new Date(post.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) + '</time>\n        </div>\n      </div>\n      ' + sourcesHtml + '\n      <div class="disclaimer">\n        <h4>Financial Disclaimer</h4>\n        <p>This briefing is market commentary and educational content, not financial advice. BlackVant and its analysts are not licensed financial advisors. Trading crypto, gold, and forex involves substantial risk of loss. Always consult a qualified financial professional before making investment decisions. Data sourced from the references above and may be delayed.</p>\n      </div>\n    </section>\n  ';

  const head = headTags({
    title: post.title + ' — The Daily Signal',
    description: post.description,
    path: '/blog/' + post.slug + '/',
    type: 'article',
    publishedTime: post.date + 'T00:00:00Z',
    jsonLd: newsArticleJsonLd,
  });

  return head + '\n    <a href="#content" class="skip-link">Skip to article</a>\n\n    ' + navHtml() + '\n\n    <div class="container" id="content">\n      <nav style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.16em; color: rgba(245,245,247,0.35); margin-bottom: 1rem;">\n        <a href="/" style="color: rgba(245,245,247,0.65); text-decoration: none;">The Daily Signal</a>\n        <span style="color: rgba(245,245,247,0.2);">›</span>\n        <span style="color: #FFB800;">' + escapeHtml(post.category) + '</span>\n      </nav>\n\n      <div style="margin-bottom: 1.5rem;">\n        <div style="display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; margin-bottom: 0.75rem;">\n          <span style="border: 1px solid rgba(255,184,0,0.25); background: rgba(255,184,0,0.08); color: #FFB800; font-weight: 600; font-size: 0.7rem; padding: 0.125rem 0.5rem; border-radius: 4px; text-transform: uppercase; letter-spacing: 0.18em;">' + escapeHtml(post.category) + '</span>\n          <span style="font-family: ui-monospace, monospace; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.16em; color: rgba(245,245,247,0.3);">Briefing · ' + escapeHtml(post.date) + '</span>\n        </div>\n        <h1>' + escapeHtml(post.title) + '</h1>\n        <p style="max-width: 48rem; font-size: 1rem; color: rgba(245,245,247,0.55); line-height: 1.75;">' + escapeHtml(post.description) + '</p>\n        <div style="display: flex; flex-wrap: wrap; gap: 1rem; align-items: center; margin-top: 1.5rem; padding-top: 1rem; border-top: 1px solid rgba(255,255,247,0.08); font-size: 0.75rem; color: rgba(245,245,247,0.4); text-transform: uppercase; letter-spacing: 0.14em;">\n          <span style="display: flex; align-items: center; gap: 0.25rem;"><span style="color: #FFB800;">●</span>' + escapeHtml(post.author) + '</span>\n          <span>·</span>\n          <time>' + new Date(post.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }) + '</time>\n          <span>·</span>\n          <span>' + (post.readingMinutes || 5) + ' min read</span>\n        </div>\n      </div>\n\n      ' + keyTakeawaysHtml + '\n\n      <div class="article-content">\n        ' + contentHtml + '\n      </div>\n\n      ' + authorMethodologyHtml + '\n\n      <section style="margin-top: 3rem; padding: 1.5rem; border: 1px solid rgba(255,184,0,0.2); background: rgba(255,184,0,0.05); border-radius: 8px;">\n        <h3 style="font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.2em; color: #FFB800; margin: 0 0 1rem 0;">Data &amp; Editorial Standards</h3>\n        <p style="font-size: 0.85rem; color: rgba(245,245,247,0.65); line-height: 1.7; margin: 0 0 0.75rem 0;">Market data is sourced from verified spot feeds and public exchanges. ETF flow data comes from official fund filings. Central bank schedules are taken from published policy calendars. All briefings separate observation from interpretation, and every briefing ends with risk — never a promise. BlackVant is not a financial adviser; content is for educational purposes only.</p>\n      </section>\n\n      <a href="/" class="back-link">← All market briefings</a>\n  ' + footerTags();
}

/* ── Main ─────────────────────────────────────────────────────────────── */

async function main() {
  const posts = readPosts();
  console.log('[prerender] ' + posts.length + ' artikel ditemukan.');

  // Pastikan folder dist ada
  fs.mkdirSync(DIST, { recursive: true });
  fs.mkdirSync(DIST_BLOG_DIR, { recursive: true });

  // 1. Halaman utama /
  const homeHtml = renderHomepage(posts);
  fs.writeFileSync(path.join(DIST, 'index.html'), homeHtml, 'utf8');
  console.log('[prerender] Ditulis: /index.html');

  // 2. Halaman /about
  const aboutHtml = renderAboutPage();
  const aboutDir = path.join(DIST, 'about');
  fs.mkdirSync(aboutDir, { recursive: true });
  fs.writeFileSync(path.join(aboutDir, 'index.html'), aboutHtml, 'utf8');
  console.log('[prerender] Ditulis: /about/index.html');

  // 3. Halaman /affiliate
  const affiliateHtml = renderAffiliatePage();
  const affiliateDir = path.join(DIST, 'affiliate');
  fs.mkdirSync(affiliateDir, { recursive: true });
  fs.writeFileSync(path.join(affiliateDir, 'index.html'), affiliateHtml, 'utf8');
  console.log('[prerender] Ditulis: /affiliate/index.html');

  // 4. Halaman /privacy
  const privacyHtml = renderLegalPage('privacy');
  const privacyDir = path.join(DIST, 'privacy');
  fs.mkdirSync(privacyDir, { recursive: true });
  fs.writeFileSync(path.join(privacyDir, 'index.html'), privacyHtml, 'utf8');
  console.log('[prerender] Ditulis: /privacy/index.html');

  // 5. Halaman /terms
  const termsHtml = renderLegalPage('terms');
  const termsDir = path.join(DIST, 'terms');
  fs.mkdirSync(termsDir, { recursive: true });
  fs.writeFileSync(path.join(termsDir, 'index.html'), termsHtml, 'utf8');
  console.log('[prerender] Ditulis: /terms/index.html');

  // 6. Halaman Phase 3 — /knowledge
  const knowledgeHtml = renderKnowledgePage();
  const knowledgeDir = path.join(DIST, 'knowledge');
  fs.mkdirSync(knowledgeDir, { recursive: true });
  fs.writeFileSync(path.join(knowledgeDir, 'index.html'), knowledgeHtml, 'utf8');
  console.log('[prerender] Ditulis: /knowledge/index.html');

  // 7. Halaman Phase 3 — /editorial-policy
  const editorialHtml = renderEditorialPolicyPage();
  const editorialDir = path.join(DIST, 'editorial-policy');
  fs.mkdirSync(editorialDir, { recursive: true });
  fs.writeFileSync(path.join(editorialDir, 'index.html'), editorialHtml, 'utf8');
  console.log('[prerender] Ditulis: /editorial-policy/index.html');

  // 8. Halaman Phase 3 — /methodology/neural-market-engine
  const nmeHtml = renderNeuralMarketEnginePage();
  const nmeDir = path.join(DIST, 'methodology', 'neural-market-engine');
  fs.mkdirSync(nmeDir, { recursive: true });
  fs.writeFileSync(path.join(nmeDir, 'index.html'), nmeHtml, 'utf8');
  console.log('[prerender] Ditulis: /methodology/neural-market-engine/index.html');

  // 9. Halaman Phase 3 — /methodology/data-sources
  const dsHtml = renderDataSourcesPage();
  const dsDir = path.join(DIST, 'methodology', 'data-sources');
  fs.mkdirSync(dsDir, { recursive: true });
  fs.writeFileSync(path.join(dsDir, 'index.html'), dsHtml, 'utf8');
  console.log('[prerender] Ditulis: /methodology/data-sources/index.html');

  // 10. Halaman Phase 3 — /markets/crypto
  const cryptoHtml = renderCryptoMarketsPage();
  const cryptoDir = path.join(DIST, 'markets', 'crypto');
  fs.mkdirSync(cryptoDir, { recursive: true });
  fs.writeFileSync(path.join(cryptoDir, 'index.html'), cryptoHtml, 'utf8');
  console.log('[prerender] Ditulis: /markets/crypto/index.html');

  // 11. Halaman Phase 3 — /markets/gold
  const goldHtml = renderGoldMarketsPage();
  const goldDir = path.join(DIST, 'markets', 'gold');
  fs.mkdirSync(goldDir, { recursive: true });
  fs.writeFileSync(path.join(goldDir, 'index.html'), goldHtml, 'utf8');
  console.log('[prerender] Ditulis: /markets/gold/index.html');

  // 12. Halaman Phase 3 — /education/risk-management
  const riskHtml = renderRiskManagementPage();
  const riskDir = path.join(DIST, 'education', 'risk-management');
  fs.mkdirSync(riskDir, { recursive: true });
  fs.writeFileSync(path.join(riskDir, 'index.html'), riskHtml, 'utf8');
  console.log('[prerender] Ditulis: /education/risk-management/index.html');

  // 4. Bersihkan artikel lama dari prerender di dist (hanya direktori yang mengandungi index.html)
  if (fs.existsSync(DIST_BLOG_DIR)) {
    const blogEntries = fs.readdirSync(DIST_BLOG_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory());

    for (const entry of blogEntries) {
      const indexPath = path.join(DIST_BLOG_DIR, entry.name, 'index.html');
      if (fs.existsSync(indexPath)) {
        fs.rmSync(path.join(DIST_BLOG_DIR, entry.name), { recursive: true });
        console.log('[prerender] Bersihkan artikel lama: /blog/' + entry.name + '/');
      }
    }
  }

  // 5. Jana HTML statik untuk setiap artikel (tulis ke dist/blog)
  for (const post of posts) {
    const articleHtml = renderArticle(post);
    const articleDir = path.join(DIST_BLOG_DIR, post.slug);
    fs.mkdirSync(articleDir, { recursive: true });
    fs.writeFileSync(path.join(articleDir, 'index.html'), articleHtml, 'utf8');
    console.log('[prerender] Ditulis: /blog/' + post.slug + '/index.html');
  }

  console.log('[prerender] Selesai. Fail HTML statik berada di dist/');
}

main().catch((error) => {
  console.error('[prerender] Ralat:', error);
  process.exit(1);
});
