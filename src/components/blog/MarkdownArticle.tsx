import type { ReactNode } from 'react';
import {
  isSafeHref,
  isSafeImageSrc,
  type MarkdownBlock,
} from '../../lib/markdown';

interface MarkdownArticleProps {
  blocks: MarkdownBlock[];
  className?: string;
}

const INLINE_TOKEN =
  /(!?\[[^\]]*\]\([^)\s]+(?:\s+"[^"]*")?\)|\*\*[^*]+\*\*|__[^_]+__|~~[^~]+~~|\*[^*\n]+\*|_[^_\n]+_|`[^`]+`)/g;

function renderToken(token: string, key: string, depth: number): ReactNode {
  if (token.startsWith('!')) {
    const image = token.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (!image) return token;
    const [, alt, src, title] = image;
    if (!isSafeImageSrc(src)) return token;

    return (
      <img
        key={key}
        src={src}
        alt={alt}
        title={title || undefined}
        loading="lazy"
        decoding="async"
        className="my-8 w-full rounded-xl border border-white/10 object-cover"
      />
    );
  }

  if (token.startsWith('[')) {
    const link = token.match(/^\[([^\]]+)\]\(([^)\s]+)(?:\s+"([^"]*)")?\)$/);
    if (!link) return token;
    const [, label, href, title] = link;
    if (!isSafeHref(href)) return token;

    const external = /^(https?:\/\/|mailto:)/i.test(href);
    return (
      <a
        key={key}
        href={href}
        title={title || undefined}
        target={external ? '_blank' : undefined}
        rel={external ? 'noopener noreferrer' : undefined}
        className="font-medium text-accent-primary underline decoration-accent-primary/35 underline-offset-4 transition-colors hover:text-accent-highlight hover:decoration-accent-primary"
      >
        {renderInline(label, `${key}-label`, depth + 1)}
      </a>
    );
  }

  if ((token.startsWith('**') && token.endsWith('**')) || (token.startsWith('__') && token.endsWith('__'))) {
    return (
      <strong key={key} className="font-semibold text-text-primary">
        {renderInline(token.slice(2, -2), `${key}-strong`, depth + 1)}
      </strong>
    );
  }

  if (token.startsWith('~~') && token.endsWith('~~')) {
    return (
      <del key={key} className="text-white/45">
        {renderInline(token.slice(2, -2), `${key}-del`, depth + 1)}
      </del>
    );
  }

  if (token.startsWith('`') && token.endsWith('`')) {
    return (
      <code
        key={key}
        className="rounded border border-white/[0.08] bg-white/[0.06] px-1.5 py-0.5 font-mono text-[0.88em] text-accent-highlight"
      >
        {token.slice(1, -1)}
      </code>
    );
  }

  if (
    (token.startsWith('*') && token.endsWith('*')) ||
    (token.startsWith('_') && token.endsWith('_'))
  ) {
    return (
      <em key={key} className="text-white/80">
        {renderInline(token.slice(1, -1), `${key}-em`, depth + 1)}
      </em>
    );
  }

  return token;
}

function renderInline(text: string, keyPrefix: string, depth = 0): ReactNode[] {
  if (depth > 4) return [text];

  // Hard break markdown (dua ruang di hujung baris / backslash).
  if (text.includes('\n')) {
    const lines = text.split('\n');
    const nodes: ReactNode[] = [];
    lines.forEach((line, index) => {
      if (index > 0) nodes.push(<br key={`${keyPrefix}-br-${index}`} />);
      nodes.push(...renderInline(line, `${keyPrefix}-line-${index}`, depth));
    });
    return nodes;
  }

  const nodes: ReactNode[] = [];
  const pattern = new RegExp(INLINE_TOKEN.source, 'g');
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let tokenIndex = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    nodes.push(renderToken(match[0], `${keyPrefix}-${tokenIndex}`, depth));
    lastIndex = pattern.lastIndex;
    tokenIndex += 1;
  }

  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

const HEADING_CLASS: Record<number, string> = {
  1: 'mt-12 text-3xl font-semibold tracking-[-0.03em] text-text-primary sm:text-4xl',
  2: 'mt-14 border-t border-white/[0.09] pt-8 text-2xl font-semibold tracking-[-0.025em] text-text-primary sm:text-[1.75rem]',
  3: 'mt-10 text-xl font-semibold tracking-[-0.02em] text-text-primary sm:text-[1.35rem]',
  4: 'mt-8 text-lg font-semibold text-text-primary',
  5: 'mt-6 text-base font-semibold uppercase tracking-[0.12em] text-accent-primary',
  6: 'mt-6 text-sm font-semibold uppercase tracking-[0.12em] text-white/60',
};

/** Render blok markdown sebagai artikel editorial. */
export function MarkdownArticle({ blocks, className = '' }: MarkdownArticleProps) {
  const firstParagraph = blocks.findIndex((block) => block.type === 'paragraph');

  return (
    <div className={`article-prose ${className}`}>
      {blocks.map((block, index) => {
        switch (block.type) {
          case 'heading': {
            const Tag = `h${block.level}` as 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
            return (
              <Tag
                key={`${block.id}-${index}`}
                id={block.id}
                className={`${HEADING_CLASS[block.level]} scroll-mt-28 text-balance`}
              >
                {renderInline(block.text, `h-${index}`)}
              </Tag>
            );
          }

          case 'paragraph': {
            const isLead = index === firstParagraph;
            return (
              <p
                key={`p-${index}`}
                className={
                  isLead
                    ? 'mt-8 text-pretty text-[17px] leading-[1.85] text-white/75 first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[3.4rem] first-letter:font-semibold first-letter:leading-[0.78] first-letter:text-accent-primary sm:text-[18px]'
                    : 'mt-6 text-pretty text-[16.5px] leading-[1.85] text-white/70 sm:text-[17px]'
                }
              >
                {renderInline(block.text, `p-${index}`)}
              </p>
            );
          }

          case 'list':
            return block.ordered ? (
              <ol key={`ol-${index}`} className="mt-6 space-y-3 pl-5 text-[16.5px] leading-[1.8] text-white/70 marker:font-semibold marker:text-accent-primary">
                {block.items.map((item, itemIndex) => (
                  <li key={`li-${index}-${itemIndex}`} className="list-decimal pl-1">
                    {renderInline(item, `li-${index}-${itemIndex}`)}
                  </li>
                ))}
              </ol>
            ) : (
              <ul key={`ul-${index}`} className="mt-6 space-y-3 pl-5 text-[16.5px] leading-[1.8] text-white/70 marker:text-accent-primary">
                {block.items.map((item, itemIndex) => (
                  <li key={`li-${index}-${itemIndex}`} className="list-disc pl-1">
                    {renderInline(item, `li-${index}-${itemIndex}`)}
                  </li>
                ))}
              </ul>
            );

          case 'blockquote':
            return (
              <blockquote
                key={`quote-${index}`}
                className="my-10 border-l-2 border-accent-primary/70 bg-accent-primary/[0.045] py-4 pl-5 pr-5 text-[17px] italic leading-[1.8] text-white/75 sm:pl-6"
              >
                {renderInline(block.text, `quote-${index}`)}
              </blockquote>
            );

          case 'code':
            return (
              <pre
                key={`code-${index}`}
                className="my-8 overflow-x-auto rounded-xl border border-white/10 bg-[#0B0B10] p-4 text-[13px] leading-relaxed text-white/75"
              >
                <code className="font-mono">{block.code}</code>
              </pre>
            );

          case 'hr':
            return <hr key={`hr-${index}`} className="my-12 border-white/[0.09]" />;

          case 'image':
            return (
              <figure key={`img-${index}`} className="my-9">
                {isSafeImageSrc(block.src) ? (
                  <img
                    src={block.src}
                    alt={block.alt}
                    loading="lazy"
                    decoding="async"
                    className="w-full rounded-xl border border-white/10"
                  />
                ) : null}
                {block.alt ? (
                  <figcaption className="mt-3 text-[11px] leading-relaxed text-white/40">
                    {block.alt}
                  </figcaption>
                ) : null}
              </figure>
            );

          default:
            return null;
        }
      })}
    </div>
  );
}

export default MarkdownArticle;
