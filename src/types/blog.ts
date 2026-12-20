/** Metadata artikel blog yang dijana semasa build oleh `vite-plugins/blogManifest.ts`. */
export interface BlogPostMeta {
  slug: string;
  /** Nama fail markdown di `public/blog/`. */
  file: string;
  title: string;
  description: string;
  /** Tarikh ISO `YYYY-MM-DD`. */
  date: string;
  tags: string[];
  author: string;
  readingMinutes: number;
  /** Poin utama untuk Key Takeawaks (opsional, diambil daripada frontmatter). */
  keyTakeaways?: string[];
  /** Sumber rujukan data pasaran (opsional, diambil daripada frontmatter). */
  sources?: Array<{ name: string; url: string }>;
}
