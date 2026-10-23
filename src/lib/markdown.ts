/**
 * Parser Markdown ringan untuk artikel blog.
 *
 * Tiada HTML mentah digunakan. Semua teks dirender sebagai React node, jadi
 * kandungan markdown tidak boleh menyuntik `<script>` atau pengendali HTML.
 * Hanya subset Markdown yang digunakan oleh editorial BlackVant disokong:
 * tajuk, perenggan, senarai, blockquote, kod, garis pemisah, pautan, imej,
 * tebal, italik, coret dan kod sebaris.
 */

export type MarkdownBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6; text: string; id: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'blockquote'; text: string }
  | { type: 'code'; language: string; code: string }
  | { type: 'hr' }
  | { type: 'image'; alt: string; src: string };

const FRONTMATTER = /^---[ \t]*\n([\s\S]*?)\n---[ \t]*(?:\n|$)/;

/** Buang blok frontmatter YAML di awal fail. */
export function stripFrontmatter(source: string): string {
  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const match = normalized.match(FRONTMATTER);
  return match ? normalized.slice(match[0].length) : normalized;
}

function slugifyHeading(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[`*_~[\]()]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/[\s_]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || 'section';
}

function isFence(line: string): boolean {
  return /^ {0,3}(```|~~~)/.test(line);
}

function isHeading(line: string): boolean {
  return /^ {0,3}#{1,6}[ \t]+/.test(line);
}

function isHr(line: string): boolean {
  return /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/.test(line);
}

function isBlockquote(line: string): boolean {
  return /^ {0,3}>/.test(line);
}

function isUnorderedList(line: string): boolean {
  return /^ {0,3}[-*+][ \t]+/.test(line);
}

function isOrderedList(line: string): boolean {
  return /^ {0,3}\d+[.)][ \t]+/.test(line);
}

function isBlockStart(line: string): boolean {
  return (
    isFence(line) ||
    isHeading(line) ||
    isHr(line) ||
    isBlockquote(line) ||
    isUnorderedList(line) ||
    isOrderedList(line)
  );
}

function joinParagraph(lines: string[]): string {
  let text = '';

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (index === 0) {
      text = line;
      return;
    }

    const previous = lines[index - 1];
    const hardBreak = / {2,}$/.test(previous) || /\\$/.test(previous.trim());
    text = hardBreak ? `${text.replace(/\\$/, '')}\n${line}` : `${text} ${line}`;
  });

  return text;
}

function collectList(lines: string[], start: number, ordered: boolean): {
  items: string[];
  next: number;
} {
  const items: string[] = [];
  const pattern = ordered ? /^ {0,3}\d+[.)][ \t]+/ : /^ {0,3}[-*+][ \t]+/;
  let index = start;

  while (index < lines.length) {
    const line = lines[index];

    if (pattern.test(line)) {
      items.push(line.replace(pattern, '').trim());
      index += 1;
      continue;
    }

    // Baris sambungan (indent) milik item terakhir.
    if (items.length > 0 && /^\s{2,}\S/.test(line)) {
      items[items.length - 1] = `${items[items.length - 1]} ${line.trim()}`;
      index += 1;
      continue;
    }

    break;
  }

  return { items, next: index };
}

/** Pecahkan markdown kepada blok-blok struktur. */
export function parseMarkdown(source: string): MarkdownBlock[] {
  const lines = stripFrontmatter(source).split('\n');
  const blocks: MarkdownBlock[] = [];
  const headingIds = new Map<string, number>();
  let index = 0;

  const uniqueId = (text: string): string => {
    const base = slugifyHeading(text);
    const count = headingIds.get(base) ?? 0;
    headingIds.set(base, count + 1);
    return count === 0 ? base : `${base}-${count}`;
  };

  while (index < lines.length) {
    const line = lines[index];

    if (!line.trim()) {
      index += 1;
      continue;
    }

    if (isFence(line)) {
      const language = line.trim().replace(/^(```|~~~)/, '').trim();
      const code: string[] = [];
      index += 1;

      while (index < lines.length && !/^ {0,3}(```|~~~)[ \t]*$/.test(lines[index])) {
        code.push(lines[index]);
        index += 1;
      }

      if (index < lines.length) index += 1;
      blocks.push({ type: 'code', language, code: code.join('\n') });
      continue;
    }

    if (isHeading(line)) {
      const match = line.match(/^ {0,3}(#{1,6})[ \t]+(.+?)[ \t]*#*[ \t]*$/);
      if (match) {
        const text = match[2].trim();
        blocks.push({
          type: 'heading',
          level: match[1].length as 1 | 2 | 3 | 4 | 5 | 6,
          text,
          id: uniqueId(text),
        });
      }
      index += 1;
      continue;
    }

    if (isHr(line)) {
      blocks.push({ type: 'hr' });
      index += 1;
      continue;
    }

    if (isBlockquote(line)) {
      const quote: string[] = [];
      while (index < lines.length && isBlockquote(lines[index])) {
        quote.push(lines[index].replace(/^ {0,3}>[ \t]?/, ''));
        index += 1;
      }
      blocks.push({ type: 'blockquote', text: joinParagraph(quote) });
      continue;
    }

    if (isUnorderedList(line) || isOrderedList(line)) {
      const ordered = isOrderedList(line);
      const result = collectList(lines, index, ordered);
      if (result.items.length > 0) {
        blocks.push({ type: 'list', ordered, items: result.items });
      }
      index = result.next;
      continue;
    }

    const image = line.match(/^ {0,3}!\[([^\]]*)\]\(([^)\s]+)(?:[ \t]+"[^"]*")?\)[ \t]*$/);
    if (image) {
      blocks.push({ type: 'image', alt: image[1], src: image[2] });
      index += 1;
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) {
      paragraph.push(lines[index]);
      index += 1;
    }

    if (paragraph.length > 0) {
      blocks.push({ type: 'paragraph', text: joinParagraph(paragraph) });
    } else {
      // Jaring keselamatan supaya gelung tidak tersekat.
      index += 1;
    }
  }

  return blocks;
}

/** Ekstrak tajuk H2/H3 untuk jadual kandungan. */
export function extractHeadings(
  blocks: MarkdownBlock[],
): Array<{ id: string; text: string; level: 2 | 3 }> {
  return blocks
    .filter(
      (block): block is Extract<MarkdownBlock, { type: 'heading' }> =>
        block.type === 'heading' && (block.level === 2 || block.level === 3),
    )
    .map((block) => ({ id: block.id, text: block.text, level: block.level as 2 | 3 }));
}

/** Hanya pautan selamat dibenarkan — menghalang `javascript:` dan `data:`. */
export function isSafeHref(href: string): boolean {
  const value = href.trim();
  if (!value) return false;
  if (value.startsWith('#') || value.startsWith('/')) return true;
  return /^(https?:\/\/|mailto:)/i.test(value);
}

/** Imej hanya daripada sumber relatif atau HTTP(S). */
export function isSafeImageSrc(src: string): boolean {
  const value = src.trim();
  if (!value) return false;
  if (value.startsWith('/')) return true;
  return /^https?:\/\//i.test(value);
}

/** Buang penanda markdown untuk teks biasa (contoh: label aria). */
export function plainText(value: string): string {
  return value
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
