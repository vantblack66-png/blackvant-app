/**
 * Komponen "Key Takeaways" — 3-4 poin utama di bahagian atas setiap artikel,
 * supaya mudah difahami dan dipetik oleh crawler AI (GEO).
 */
export function KeyTakeaways({ points }: { points: string[] }) {
  return (
    <section
      aria-labelledby="key-takeaways-heading"
      className="mt-8 rounded-xl border border-white/[0.09] bg-white/[0.025] p-6 sm:p-8 backdrop-blur-md"
    >
      <h2
        id="key-takeaways-heading"
        className="flex items-center gap-2 border-b border-white/[0.08] pb-3 mb-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-accent-primary"
      >
        <span className="h-1 w-1 rounded-full bg-accent-primary" aria-hidden="true" />
        Key Takeaways
      </h2>
      <ol className="space-y-3 text-[12.5px] leading-relaxed text-white/70 sm:text-[13px]">
        {points.map((point, index) => (
          <li key={index} className="flex items-start gap-3">
            <span className="mt-0.5 shrink-0 rounded-full bg-accent-primary px-2 py-0.5 text-[9px] font-bold text-ink">
              {index + 1}
            </span>
            <p className="leading-snug">{point}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
