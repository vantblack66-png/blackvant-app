/**
 * Vite plugin — bina manifest artikel blog daripada `public/blog/*.md`.
 *
 * Mengapa plugin?
 * - Folder `public/` tidak diproses oleh Vite, jadi `import.meta.glob` tidak
 *   boleh menyenaraikan fail markdown di situ.
 * - Frontend SPA tidak boleh membaca senarai fail direktori.
 *
 * Plugin ini membaca frontmatter setiap fail semasa build/dev dan mendedahkan
 * metadata melalui modul maya `virtual:blog-posts`. Kandungan penuh markdown
 * pula diambil pada runtime daripada `/blog/<fail>.md` (lihat blogService).
 */

import fs from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

export const BLOG_VIRTUAL_ID = 'virtual:blog-posts';
const RESOLVED_ID = `\0${BLOG_VIRTUAL_ID}`;

export interface BlogPostManifestItem {
  slug: string;
  file: string;
  title: string;
  description: string;
  date: string;
  tags: string[];
  author: string;
  readingMinutes: number;
  keyTakeaways?: string[];
  sources?: Array<{ name: string; url: string }>;
}

interface Frontmatter {
  data: Record<string, string | string[]>;
  body: string;
}

function unquote(value: string): string {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const inner = trimmed.slice(1, -1);
    if (trimmed.startsWith('"')) {
      try {
        return JSON.parse(trimmed) as string;
      } catch {
        return inner.replace(/\\"/g, '"');
      }
    }
    return inner.replace(/''/g, "'");
  }
  return trimmed;
}

function parseInlineList(value: string): string[] {
  return value
    .slice(1, -1)
    .split(',')
    .map(unquote)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Parser frontmatter YAML ringkas — cukup untuk format artikel BlackVant. */
export function parseFrontmatter(source: string): Frontmatter {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const match = normalized.match(/^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/);

  if (!match) {
    return { data: {}, body: normalized };
  }

  const data: Record<string, string | string[]> = {};
  const lines = match[1].split('\n');

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.trim() || line.trimStart().startsWith('#')) continue;

    const pair = line.match(/^([A-Za-z0-9_-]+):[ \t]*(.*)$/);
    if (!pair) continue;

    const key = pair[1];
    const rawValue = pair[2].trim();

    if (!rawValue) {
      // Senarai gaya YAML:
      // tags:
      //   - crypto
      //   - gold
      const items: string[] = [];
      while (index + 1 < lines.length && /^\s*-\s+/.test(lines[index + 1])) {
        index += 1;
        items.push(unquote(lines[index].replace(/^\s*-\s+/, '')));
      }
      data[key] = items;
      continue;
    }

    data[key] = rawValue.startsWith('[') && rawValue.endsWith(']')
      ? parseInlineList(rawValue)
      : unquote(rawValue);
  }

  return { data, body: normalized.slice(match[0].length) };
}

function slugify(value: string): string {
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

function firstHeading(body: string): string | null {
  const match = body.match(/^#{1,3}[ \t]+(.+)$/m);
  return match ? match[1].replace(/[*_`]/g, '').trim() : null;
}

function firstParagraph(body: string): string | null {
  const withoutCode = body.replace(/```[\s\S]*?```/g, '\n');
  const blocks = withoutCode.split(/\n{2,}/);

  for (const block of blocks) {
    const text = block
      .replace(/^#{1,6}[ \t]+/gm, '')
      .replace(/^[>*-][ \t]+/gm, '')
      .replace(/[*_`[\]]/g, '')
      .replace(/\([^)]*\)/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text.length > 20) return text;
  }

  return null;
}

function truncate(value: string, max: number): string {
  if (value.length <= max) return value;
  const cut = value.slice(0, max + 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${cut.slice(0, lastSpace > 0 ? lastSpace : max).trim()}…`;
}

function readingMinutes(body: string): number {
  const words = body
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/[#>*_`~-]/g, ' ')
    .split(/\s+/)
    .filter(Boolean).length;

  return Math.max(1, Math.round(words / 220));
}

function asString(value: string | string[] | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asTags(value: string | string[] | undefined): string[] {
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

/** Parse `keyTakeaways` frontmatter — senarai poin dipisah koma atau baris baru. */
function parseKeyTakeaways(value: string | string[] | undefined): string[] | undefined {
  if (!value) return undefined;
  const items = Array.isArray(value)
    ? value.filter(Boolean)
    : String(value).split(/[,\n]/).map((item) => item.trim()).filter(Boolean);
  return items;
}

/** Parse `sources` frontmatter — format "Nama: URL" dipisah baris baru atau koma. */
function parseSources(value: string | string[] | undefined): Array<{ name: string; url: string }> | undefined {
  if (!value) return undefined;
  const rawItems = Array.isArray(value)
    ? value.filter(Boolean)
    : String(value).split(/[,\n]/).map((item) => item.trim()).filter(Boolean);

  return rawItems
    .map((item) => {
      const colon = item.indexOf(':');
      if (colon === -1) return { name: item, url: '' };
      return { name: item.slice(0, colon).trim(), url: item.slice(colon + 1).trim() };
    })
    .filter((s) => s.url);
}

/** Baca semua artikel markdown dan pulangkan metadata yang telah disusun. */
export function readBlogManifest(root: string): BlogPostManifestItem[] {
  const blogDir = path.join(root, 'public', 'blog');

  if (!fs.existsSync(blogDir)) return [];

  const files = fs
    .readdirSync(blogDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.toLowerCase().endsWith('.md'))
    .map((entry) => entry.name)
    .sort();

  const posts: BlogPostManifestItem[] = [];
  const seenSlugs = new Set<string>();

  for (const file of files) {
    const source = fs.readFileSync(path.join(blogDir, file), 'utf8');
    const { data, body } = parseFrontmatter(source);
    const fileDateMatch = file.match(/^(\d{4}-\d{2}-\d{2})/);
    const frontmatterDate = asString(data.date);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(frontmatterDate)
      ? frontmatterDate
      : fileDateMatch?.[1] ?? '1970-01-01';

    const title =
      asString(data.title) || firstHeading(body) || file.replace(/\.md$/i, '').replace(/[-_]/g, ' ');
    const rawSlug = asString(data.slug);
    const slug = /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(rawSlug)
      ? rawSlug
      : slugify(rawSlug || title || file.replace(/\.md$/i, ''));

    if (!slug) {
      console.warn(`[blog] Skip ${file}: slug tidak sah.`);
      continue;
    }

    if (seenSlugs.has(slug)) {
      console.warn(`[blog] Skip ${file}: slug "${slug}" sudah digunakan.`);
      continue;
    }

    seenSlugs.add(slug);

    posts.push({
      slug,
      file,
      title,
      description:
        asString(data.description) ||
        truncate(firstParagraph(body) || title, 158),
      date,
      tags: asTags(data.tags),
      author: asString(data.author) || 'BlackVant Research',
      readingMinutes: readingMinutes(body),
      keyTakeaways: parseKeyTakeaways(data.keyTakeaways),
      sources: parseSources(data.sources),
    });
  }

  return posts.sort((a, b) => {
    const byDate = b.date.localeCompare(a.date);
    return byDate !== 0 ? byDate : a.file.localeCompare(b.file);
  });
}

export function blogManifestPlugin(): Plugin {
  let root = process.cwd();

  return {
    name: 'blackvant-blog-manifest',

    configResolved(config) {
      root = config.root;
    },

    resolveId(id) {
      return id === BLOG_VIRTUAL_ID ? RESOLVED_ID : null;
    },

    load(id) {
      if (id !== RESOLVED_ID) return null;

      const posts = readBlogManifest(root);
      return `export const blogPosts = ${JSON.stringify(posts, null, 2)};\n`;
    },

    configureServer(server) {
      const blogDir = path.join(root, 'public', 'blog');
      server.watcher.add(blogDir);

      server.watcher.on('all', (event, file) => {
        const normalized = file.replace(/\\/g, '/');
        if (!normalized.includes('/public/blog/') || !normalized.endsWith('.md')) return;
        if (event !== 'add' && event !== 'change' && event !== 'unlink') return;

        const virtualModule = server.moduleGraph.getModuleById(RESOLVED_ID);
        if (virtualModule) server.moduleGraph.invalidateModule(virtualModule);
        server.ws.send({ type: 'full-reload' });
      });
    },
  };
}
