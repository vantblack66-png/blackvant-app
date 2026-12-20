
export interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onChange: (page: number) => void;
  className?: string;
}

export function Pagination({
  page,
  pageSize,
  total,
  onChange,
  className = '',
}: PaginationProps) {
  const totalPages = Math.ceil(total / pageSize);
  if (totalPages <= 1) return null;

  const pagesToShow = 3;
  const startPage = Math.max(1, Math.min(page - Math.floor(pagesToShow / 2), totalPages - pagesToShow + 1));
  const endPage = Math.min(totalPages, startPage + pagesToShow - 1);

  const goTo = (p: number) => {
    if (p >= 1 && p <= totalPages && p !== page) onChange(p);
  };

  return (
    <nav role="navigation" aria-label="Pagination" className={`flex items-center justify-between gap-2 ${className}`}>
      <button
        type="button"
        disabled={page === 1}
        onClick={() => goTo(page - 1)}
        className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[11px] font-medium text-text-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:border-white/25 hover:bg-white/[0.06]"
      >
        Prev
      </button>

      <div className="flex items-center gap-1">
        {startPage > 1 && (
          <button type="button" onClick={() => goTo(1)} className="rounded-lg px-3 py-2 text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors">
            1
          </button>
        )}
        {startPage > 2 && (
          <span className="px-2 text-[11px] text-text-tertiary">…</span>
        )}
        {[...Array(endPage - startPage + 1)].map((_, i) => {
          const p = startPage + i;
          const isActive = p === page;
          return (
            <button
              key={p}
              type="button"
              onClick={() => goTo(p)}
              className={`rounded-lg px-3 py-2 text-[11px] font-medium transition-colors ${
                isActive
                  ? 'bg-accent-primary text-ink shadow-[0_0_38px_-8px_rgba(255,184,0,0.35)]'
                  : 'text-text-secondary hover:text-text-primary hover:bg-white/[0.02]'
              }`}
            >
              {p}
            </button>
          );
        })}
        {endPage < totalPages - 1 && (
          <span className="px-2 text-[11px] text-text-tertiary">…</span>
        )}
        {endPage < totalPages && (
          <button type="button" onClick={() => goTo(totalPages)} className="rounded-lg px-3 py-2 text-[11px] font-medium text-text-secondary hover:text-text-primary transition-colors">
            {totalPages}
          </button>
        )}
      </div>

      <button
        type="button"
        disabled={page === totalPages}
        onClick={() => goTo(page + 1)}
        className="rounded-lg border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-[11px] font-medium text-text-secondary transition-colors disabled:opacity-40 disabled:cursor-not-allowed hover:border-white/25 hover:bg-white/[0.06]"
      >
        Next
      </button>
    </nav>
  );
}

export default Pagination;
