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
        // PALET SEMANTIK — Vantablack (dark) / Putih salji (light).
        // Nilai sebenar ditetapkan melalui CSS variables dalam index.css;
        // token ini kekal supaya semua komponen sedia ada automatik bertukar.
        // Dark: #07070A / #151821. Light: #F9FAFB / #FFFFFF.
        // ═══════════════════════════════════════════════════════════
        bg: {
          base: 'rgb(var(--bv-bg-base) / <alpha-value>)',
          panel: 'rgb(var(--bv-bg-panel) / <alpha-value>)',
          hover: 'rgb(var(--bv-bg-hover) / <alpha-value>)',
          border: 'rgb(var(--bv-bg-border) / <alpha-value>)',
        },
        text: {
          primary: 'rgb(var(--bv-text-primary) / <alpha-value>)',
          secondary: 'rgb(var(--bv-text-secondary) / <alpha-value>)',
          tertiary: 'rgb(var(--bv-text-tertiary) / <alpha-value>)',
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
        // ALIAS LAMA — dipetakan ke token semantik yang sama.
        // (border MESTI warna yang menyokong opacity /50, /20…)
        // ═══════════════════════════════════════════════════════════
        'panel': 'rgb(var(--bv-bg-panel) / <alpha-value>)',
        'border': 'rgb(var(--bv-bg-border) / <alpha-value>)',
        'ink': '#07070A',                    // teks gelap atas butang gold (kekal)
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
