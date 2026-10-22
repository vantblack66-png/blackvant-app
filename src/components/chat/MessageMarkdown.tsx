import React from 'react';

type Block =
  | { type: 'paragraph'; text: string }
  | { type: 'heading'; level: number; text: string }
  | { type: 'ul' | 'ol'; items: string[] };

/**
 * Corak inline yang disokong: **bold**, __bold__, *italic*, _italic_,
 * `kod` dan pautan Markdown biasa. Ditulis sebagai satu kumpulan tangkapan
 * supaya `String.split` kekal mudah dan tiada HTML mentah digunakan.
 */
const INLINE_PATTERN =
  /(\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*|_[^_\n]+_|`[^`\n]+`|\[[^\]\n]+\]\(https?:\/\/[^\s)]+\))/g;

const CARET = (
  <span
    aria-hidden="true"
    className="ml-1 inline-block h-4 w-1.5 translate-y-0.5 rounded-full bg-current align-baseline animate-pulse-soft motion-reduce:animate-none"
  />
);

function renderInlineLine(text: string, keyPrefix: string): React.ReactNode[] {
  const parts = text.split(INLINE_PATTERN);

  return parts.map((part, index) => {
    if (!part) return null;
    const key = `${keyPrefix}-${index}`;

    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('__') && part.endsWith('__') && part.length > 4) {
      return (
        <strong key={key} className="font-semibold text-text-primary">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={key}
          className="rounded-md bg-black/25 px-1.5 py-0.5 font-mono text-[0.85em] text-accent-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith('[') && part.includes('](')) {
      const match = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part);
      if (match) {
        return (
          <a
            key={key}
            href={match[2]}
            target="_blank"
            rel="noreferrer noopener"
            className="text-accent-primary underline underline-offset-2 transition-opacity hover:opacity-80"
          >
            {match[1]}
          </a>
        );
      }
    }

    if (
      (part.startsWith('*') && part.endsWith('*') && part.length > 2) ||
      (part.startsWith('_') && part.endsWith('_') && part.length > 2)
    ) {
      return (
        <em key={key} className="italic">
          {part.slice(1, -1)}
        </em>
      );
    }

    return <React.Fragment key={key}>{part}</React.Fragment>;
  });
}

/** Render inline sambil mengekalkan newline dalam perenggan yang sama. */
function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const lines = text.split('\n');
  const nodes: React.ReactNode[] = [];

  lines.forEach((line, index) => {
    if (index > 0) nodes.push(<br key={`${keyPrefix}-br-${index}`} />);
    nodes.push(...renderInlineLine(line, `${keyPrefix}-l${index}`));
  });

  return nodes;
}

function parseBlocks(raw: string): Block[] {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let list: Extract<Block, { type: 'ul' | 'ol' }> | null = null;

  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const text = paragraph.join('\n').trim();
    if (text) blocks.push({ type: 'paragraph', text });
    paragraph = [];
  };

  const flushList = () => {
    if (list) {
      blocks.push(list);
      list = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');

    if (!line.trim()) {
      flushParagraph();
      flushList();
      continue;
    }

    const bullet = /^\s*[-*•]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      if (!list || list.type !== 'ul') {
        flushList();
        list = { type: 'ul', items: [] };
      }
      list.items.push(bullet[1]);
      continue;
    }

    const ordered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
    if (ordered) {
      flushParagraph();
      if (!list || list.type !== 'ol') {
        flushList();
        list = { type: 'ol', items: [] };
      }
      list.items.push(ordered[1]);
      continue;
    }

    const heading = /^\s*(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
      continue;
    }

    // Baris inden selepas item senarai = sambungan item tersebut.
    if (list && /^\s{2,}/.test(rawLine)) {
      list.items[list.items.length - 1] += ` ${line.trim()}`;
      continue;
    }

    flushList();
    paragraph.push(line.replace(/^\s+/, ''));
  }

  flushParagraph();
  flushList();
  return blocks;
}

/**
 * Elak bintang/backtick mentah terpapar sekejap semasa streaming apabila
 * penanda Markdown belum ditutup.
 */
function trimOpenMarkers(text: string): string {
  let output = text;
  if (((output.match(/\*\*/g) ?? []).length % 2) === 1) {
    output = output.replace(/\*\*(?=[^*]*$)/, '');
  }
  if (((output.match(/`/g) ?? []).length % 2) === 1) {
    output = output.replace(/`(?=[^`]*$)/, '');
  }
  return output;
}

interface MessageMarkdownProps {
  content: string;
  streaming?: boolean;
}

/**
 * Pemapar Markdown ringan untuk jawapan AI — bold, italic, kod, senarai,
 * tajuk dan pautan. Tiada `dangerouslySetInnerHTML`, jadi kandungan kekal
 * selamat walaupun model menghasilkan teks luar jangka.
 */
export const MessageMarkdown: React.FC<MessageMarkdownProps> = ({ content, streaming = false }) => {
  const safeContent = streaming ? trimOpenMarkers(content) : content;
  const blocks = parseBlocks(safeContent);

  if (blocks.length === 0) {
    return streaming ? <p className="text-text-secondary">{CARET}</p> : null;
  }

  return (
    <div className="space-y-2.5">
      {blocks.map((block, index) => {
        const isLast = index === blocks.length - 1;
        const suffix = isLast && streaming ? CARET : null;

        if (block.type === 'ul' || block.type === 'ol') {
          const ListTag = block.type;
          return (
            <ListTag
              key={`list-${index}`}
              className={`space-y-1.5 pl-5 marker:text-text-tertiary ${
                ListTag === 'ul' ? 'list-disc' : 'list-decimal'
              }`}
            >
              {block.items.map((item, itemIndex) => (
                <li key={`item-${index}-${itemIndex}`}>
                  {renderInline(item, `item-${index}-${itemIndex}`)}
                  {isLast && itemIndex === block.items.length - 1 ? suffix : null}
                </li>
              ))}
            </ListTag>
          );
        }

        if (block.type === 'heading') {
          const sizeClass =
            block.level <= 2 ? 'text-base' : block.level === 3 ? 'text-[15px]' : 'text-sm';
          return (
            <p key={`heading-${index}`} className={`font-semibold text-text-primary ${sizeClass}`}>
              {renderInline(block.text, `heading-${index}`)}
              {suffix}
            </p>
          );
        }

        if (block.type === 'paragraph') {
          return (
            <p key={`paragraph-${index}`}>
              {renderInline(block.text, `paragraph-${index}`)}
              {suffix}
            </p>
          );
        }

        return null;
      })}
    </div>
  );
};

export default MessageMarkdown;
