import { describe, expect, it } from 'vitest';
import {
  extractHeadings,
  isSafeHref,
  isSafeImageSrc,
  parseMarkdown,
  stripFrontmatter,
} from './markdown';

describe('stripFrontmatter', () => {
  it('membuang blok frontmatter YAML', () => {
    const source = '---\ntitle: "Hello"\nslug: hello\n---\n\n# Body\n';
    expect(stripFrontmatter(source)).toBe('\n# Body\n');
  });

  it('membiarkan markdown tanpa frontmatter', () => {
    expect(stripFrontmatter('# Just a heading')).toBe('# Just a heading');
  });

  it('tidak memotong pemisah `---` di tengah artikel', () => {
    const source = 'Intro\n\n---\n\nOutro';
    expect(stripFrontmatter(source)).toBe(source);
  });
});

describe('parseMarkdown', () => {
  const source = [
    '## Bitcoin Steadies',
    '',
    'Bitcoin is holding **$81,603.22** today.',
    '',
    '- First point',
    '- Second point',
    '',
    '1. One',
    '2. Two',
    '',
    '> A quoted line.',
    '',
    '```js',
    'const price = 81603;',
    '```',
    '',
    '---',
    '',
    '![Chart](/og-image.png)',
  ].join('\n');

  const blocks = parseMarkdown(source);

  it('mengenal pasti tajuk, senarai, blockquote, kod, hr dan imej', () => {
    expect(blocks.map((block) => block.type)).toEqual([
      'heading',
      'paragraph',
      'list',
      'list',
      'blockquote',
      'code',
      'hr',
      'image',
    ]);
  });

  it('menyimpan teks dan metadata blok', () => {
    expect(blocks[0]).toMatchObject({ type: 'heading', level: 2, text: 'Bitcoin Steadies' });
    expect(blocks[2]).toMatchObject({ type: 'list', ordered: false, items: ['First point', 'Second point'] });
    expect(blocks[3]).toMatchObject({ type: 'list', ordered: true, items: ['One', 'Two'] });
    expect(blocks[5]).toMatchObject({ type: 'code', language: 'js' });
    expect(blocks[7]).toMatchObject({ type: 'image', alt: 'Chart', src: '/og-image.png' });
  });

  it('menjana ID tajuk unik untuk jadual kandungan', () => {
    const repeated = parseMarkdown('## Same\n\n## Same\n\n### Same');
    expect(repeated.map((block) => (block.type === 'heading' ? block.id : ''))).toEqual([
      'same',
      'same-1',
      'same-2',
    ]);

    expect(extractHeadings(repeated)).toEqual([
      { id: 'same', text: 'Same', level: 2 },
      { id: 'same-1', text: 'Same', level: 2 },
      { id: 'same-2', text: 'Same', level: 3 },
    ]);
  });

  it('menyokong hard break tanpa merosakkan perenggan', () => {
    const blocksWithBreak = parseMarkdown('Line one  \nLine two');
    expect(blocksWithBreak[0]).toMatchObject({ type: 'paragraph', text: 'Line one\nLine two' });
  });
});

describe('pengawal URL', () => {
  it('menerima pautan relatif, anchor, HTTP(S) dan mailto', () => {
    expect(isSafeHref('/blog')).toBe(true);
    expect(isSafeHref('#section')).toBe(true);
    expect(isSafeHref('https://example.com')).toBe(true);
    expect(isSafeHref('mailto:hello@example.com')).toBe(true);
  });

  it('menolak skema berbahaya', () => {
    expect(isSafeHref('javascript:alert(1)')).toBe(false);
    expect(isSafeHref('data:text/html;base64,PHNjcmlwdD4=')).toBe(false);
    expect(isSafeHref('vbscript:msgbox(1)')).toBe(false);
  });

  it('menolak imej data URI dan membenarkan imej HTTP(S)', () => {
    expect(isSafeImageSrc('data:image/svg+xml;base64,AAAA')).toBe(false);
    expect(isSafeImageSrc('https://example.com/chart.png')).toBe(true);
    expect(isSafeImageSrc('/branding/logo-mark.png')).toBe(true);
  });
});
