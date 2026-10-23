import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { MarkdownArticle } from './MarkdownArticle';
import { parseMarkdown } from '../../lib/markdown';

function render(markdown: string): string {
  return renderToStaticMarkup(<MarkdownArticle blocks={parseMarkdown(markdown)} />);
}

describe('MarkdownArticle', () => {
  it('merender tebal, pautan luaran dan tajuk', () => {
    const html = render('## Heading\n\nA **bold** claim with [a source](https://example.com).');

    expect(html).toContain('id="heading"');
    expect(html).toContain('<strong');
    expect(html).toContain('>bold</strong>');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it('mengescape HTML mentah dalam markdown', () => {
    const html = render('Before <script>alert(1)</script> after');

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('tidak menghasilkan pautan javascript:', () => {
    const html = render('[click me](javascript:alert(1))');

    expect(html).not.toContain('href="javascript');
    expect(html).toContain('click me');
  });

  it('merender senarai dan blockquote', () => {
    const html = render('- One\n- Two\n\n> Quoted');

    expect(html).toContain('<ul');
    expect(html).toContain('<li');
    expect(html).toContain('<blockquote');
    expect(html).toContain('Quoted');
  });
});
