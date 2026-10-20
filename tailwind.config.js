/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // ═══════════════════════════════════════════════════════════
        // PALET PREMIUM (gaya Binance) — token baharu
        // ═══════════════════════════════════════════════════════════
        bg: {
          base: '#07070A',                   // HITAM RASMI JENAMA
          panel: '#181a20',                  // panel
          hover: '#1e2329',                  // hover state
          border: 'rgba(255,255,255,0.08)',  // border sangat halus
        },
        text: {
          primary: '#eaecef',                // putih premium
          secondary: '#848e9c',              // kelabu label
          tertiary: '#5e6673',               // kelabu lebih gelap
        },
        accent: {
          primary: '#FFB800',                // GOLD RASMI JENAMA
          hover: '#E0A500',                  // gold hover
          soft: 'rgba(255,184,0,0.12)',      // background soft
          dark: '#B8860B',                   // gold gelap (rasmi)
          highlight: '#FFE27A',              // gold cerah (rasmi)
        },
        silver: {
          base: '#C0C0C0',                   // silver rasmi
          dark: '#7A7A7A',
          light: '#F5F5F5',
          300: '#F5F5F5',
          500: '#C0C0C0',
          700: '#7A7A7A',
        },
        up: '#0ecb81',                       // hijau
        down: '#f6465d',                     // merah
        gold: {
          400: '#FFE27A',
          500: '#FFB800',
          600: '#B8860B',
        },

        // ═══════════════════════════════════════════════════════════
        // ALIAS LAMA — dipetakan ke palet premium supaya komponen
        // sedia ada terus mendapat rupa baharu tanpa perlu diubah.
        // (border MESTI hex: komponen guna pengubah opacity /50, /20…)
        // ═══════════════════════════════════════════════════════════
        'base': '#07070A',
        'panel': '#181a20',
        'border': '#1b1b1e',                 // ≈ rgba(255,255,255,0.08) atas #07070A
        'accent-up': '#0ecb81',
        'accent-down': '#f6465d',
        'accent-ai': '#FFB800',              // accent utama = GOLD rasmi jenama
      },
      fontFamily: {
        display: ['Orbitron', 'Inter', 'system-ui', 'sans-serif'],
      },
      animation: {
        'ticker': 'ticker 40s linear infinite',
        'pulse-soft': 'pulse-soft 2s ease-in-out infinite',
        'logo-breathe': 'logo-breathe 3.4s ease-in-out infinite',
        'slide-in': 'slide-in 300ms ease-out',
        'shimmer': 'shimmer 1.5s ease-in-out infinite',
      },
      keyframes: {
        ticker: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-100%)' },
        },
        'pulse-soft': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.7' },
        },
        'logo-breathe': {
          '0%, 100%': { opacity: '0.92', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.035)' },
        },
        'slide-in': {
          '0%': { transform: 'translateX(-10px)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        shimmer: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
    },
  },
  plugins: [],
}
