import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Baca .env (tanpa prefix VITE_) — kekal di sisi server, TIDAK terdedah ke browser
  const env = loadEnv(mode, process.cwd(), '')
  const groqKey = env.GROQ_API_KEY

  // Konfigurasi proxy Groq — dikongsi oleh dev server DAN preview server,
  // supaya `npm run build && npm run preview` juga berfungsi (bukan hanya `npm run dev`).
  const groqProxy = {
    target: 'https://api.groq.com/openai/v1',
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(/^\/api\/groq/, ''),
    headers: groqKey ? { Authorization: `Bearer ${groqKey}` } : {},
  }

  return {
    // Produksi dihidangkan dari domain root (https://blackvant.space/).
    // Tetapkan secara eksplisit supaya aset tidak tercari di subpath yang salah.
    base: '/',
    plugins: [react()],
    server: {
      proxy: { '/api/groq': groqProxy },
    },
    preview: {
      proxy: { '/api/groq': groqProxy },
    },
  }
})
