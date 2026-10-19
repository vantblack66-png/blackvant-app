import { defineConfig } from 'vitest/config';

/**
 * Unit test Vitest — hanya fail dalam `src/`.
 * Ujian migrasi/DB berada di `supabase/tests` dan dijalankan melalui
 * `npm run test:db` (Node + PGlite), bukan Vitest.
 */
export default defineConfig({
  test: {
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
