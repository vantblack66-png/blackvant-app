/**
 * Komponen "Author & Data Methodology" di bahagian bawah setiap artikel.
 * Menyatakan nama penganalisis/editor, sumber rujukan data pasaran, dan
 * penafian kewangan (financial disclaimer) untuk E-E-A-T (YMYL).
 */
export function AuthorMethodology({
  author,
  sources,
  dateModified,
}: {
  author: string;
  sources: Array<{ name: string; url: string }>;
  dateModified: string;
}) {
  return (
    <section
      aria-labelledby="author-methodology-heading"
      className="mt-12 rounded-xl border border-white/[0.08] bg-white/[0.02] p-6 sm:p-8 backdrop-blur"
    >
      <h2
        id="author-methodology-heading"
        className="flex items-center gap-2 border-b border-white/[0.08] pb-3 mb-6 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-primary"
      >
        <span className="h-1 w-1 rounded-full bg-accent-primary" aria-hidden="true" />
        Author & Data Methodology
      </h2>

      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 shrink-0 rounded-full bg-accent-primary/[0.10] px-2 py-0.5 text-[9px] font-bold text-accent-primary">
            Analyst
          </span>
          <p className="text-[11px] leading-relaxed text-white/65">
            {author}
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-[9px] uppercase tracking-[0.14em] text-white/35">
          <time dateTime={dateModified}>Last updated</time>
          <span className="h-1 w-1 rounded-full bg-white/15" aria-hidden="true" />
          <time dateTime={dateModified}>{new Date(dateModified).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</time>
        </div>
      </div>

      <div className="mb-6">
        <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-white/40">
          Data Sources
        </p>
        <ul className="space-y-2 text-[11px] leading-relaxed text-white/55">
          {sources.map((source) => (
            <li key={source.url} className="flex items-start gap-2">
              <span className="mt-0.5 shrink-0 text-[8px] font-mono text-accent-primary/70">•</span>
              <a
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-accent-primary underline decoration-accent-primary/35 underline-offset-2 hover:text-accent-highlight transition-colors"
              >
                {source.name}
              </a>
            </li>
          ))}
        </ul>
      </div>

      <div className="rounded-lg border border-accent-down/25 bg-accent-down/[0.05] p-4">
        <p className="flex items-center gap-2 text-[9px] font-medium uppercase tracking-[0.18em] text-accent-down">
          <span className="h-1 w-1 rounded-full bg-accent-down/20" aria-hidden="true" />
          Financial Disclaimer
        </p>
        <p className="mt-2.5 text-[10px] leading-relaxed text-white/50">
          This briefing is market commentary and educational content, not financial
          advice. BlackVant and its analysts are not licensed financial advisors.
          Trading crypto, gold, and forex involves substantial risk of loss. Always
          consult a qualified financial professional before making investment
          decisions. Data sourced from the references above and may be delayed.
        </p>
      </div>
    </section>
  );
}
