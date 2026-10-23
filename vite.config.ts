import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { blogManifestPlugin } from './vite-plugins/blogManifest.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // Baca .env (tanpa prefix VITE_) — kekal di sisi server, TIDAK terdedah ke browser
  const env = loadEnv(mode, process.cwd(), '')
  const deepseekKey = env.DEEPSEEK_API_KEY
  const twelveDataKey = env.TWELVE_DATA_API_KEY

  // Konfigurasi proxy DeepSeek — dikongsi oleh dev server DAN preview server,
  // supaya `npm run build && npm run preview` juga berfungsi (bukan hanya `npm run dev`).
  // `/api/groq` dikekalkan sebagai alias legacy untuk konfigurasi dev lama.
  const deepseekProxy = {
    target: 'https://api.deepseek.com',
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => path.replace(/^\/api\/(deepseek|groq)/, ''),
    headers: deepseekKey ? { Authorization: 'Bearer ' + deepseekKey } : {},
  }

  // Proxy Forex (Twelve Data) — meniru Pages Function /api/forex/*.
  // API key dibaca dari .env TANPA prefix VITE_, jadi ia kekal di sisi server
  // dan tidak pernah masuk bundle browser.
  const forexProxy = {
    target: 'https://api.twelvedata.com',
    changeOrigin: true,
    secure: true,
    rewrite: (path: string) => {
      const [pathname, search] = path.split('?')
      const clean = pathname.replace(/^\/api\/forex/, '')
      const params = new URLSearchParams(search ?? '')
      // Selaras dengan Pages Function: Forex mesti UTC & menaik. Tanpa ini,
      // Twelve Data memulangkan masa tempatan bursa (candle "masa hadapan").
      if (clean === '/time_series') {
        params.set('order', 'ASC')
        params.set('timezone', 'UTC')
      }
      if (twelveDataKey) params.set('apikey', twelveDataKey)
      const query = params.toString()
      return query ? `${clean}?${query}` : clean
    },
  }

  return {
    // Produksi dihidangkan dari domain root (https://blackvant.space/).
    // Tetapkan secara eksplisit supaya aset tidak tercari di subpath yang salah.
    base: '/',
    plugins: [react(), blogManifestPlugin()],
    server: {
      proxy: {
        '/api/deepseek': deepseekProxy,
        '/api/groq': deepseekProxy,
        '/api/forex': forexProxy,
      },
    },
    preview: {
      proxy: {
        '/api/deepseek': deepseekProxy,
        '/api/groq': deepseekProxy,
        '/api/forex': forexProxy,
      },
    },
  }
})
