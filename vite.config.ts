import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Baca .env (tanpa prefix VITE_) — kekal di sisi server, TIDAK terdedah ke browser
  const env = loadEnv(mode, process.cwd(), '')
  const deepseekKey = env.DEEPSEEK_API_KEY

  // Konfigurasi proxy DeepSeek — dikongsi oleh dev server DAN preview server,
  // supaya `npm run build && npm run preview` juga berfungsi (bukan hanya `npm run dev`).
  // `/api/groq` dikekalkan sebagai alias legacy untuk konfigurasi dev lama.
  const deepseekProxy = {
    target: 'https://api.deepseek.com',
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(/^\/api\/(deepseek|groq)/, ''),
    headers: deepseekKey ? { Authorization: `Bearer ${deepseekKey}` } : {},
  }

  return {
    // Produksi dihidangkan dari domain root (https://blackvant.space/).
    // Tetapkan secara eksplisit supaya aset tidak tercari di subpath yang salah.
    base: '/',
    plugins: [react()],
    server: {
      proxy: {
        '/api/deepseek': deepseekProxy,
        '/api/groq': deepseekProxy,
      },
    },
    preview: {
      proxy: {
        '/api/deepseek': deepseekProxy,
        '/api/groq': deepseekProxy,
      },
    },
  }
})
