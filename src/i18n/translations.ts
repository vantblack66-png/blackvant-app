/**
 * File terjemahan untuk aplikasi Blackvant (Market Analysis Dashboard)
 * Format: nested object dengan dot notation untuk akses mudah
 * Default language: Indonesia (id)
 */

import { zhOverrides } from './zh';
import { esOverrides } from './es';

const id = {
    // App metadata
    app: {
      title: 'Blackvant',
      description: 'Dasbor analisis pasar berbasis AI untuk emas, perak, dan kripto'
    },

    // Navigation & Header
    header: {
      title: 'Blackvant',
      search: 'Cari aset...',
      refresh: 'Refresh',
      live: 'LIVE',
      offline: 'OFFLINE',
      connection: {
        connected: 'Live',
        connecting: 'Menghubungkan...',
        disconnected: 'Terputus',
        error: 'Kesalahan koneksi'
      }
    },

    // Sidebar
    sidebar: {
      watchlist: 'Daftar Pantau'
    },

    // Tab kanan
    tabs: {
      ai: 'Analisis AI',
      radar: 'Radar',
      chat: 'Chat AI',
      news: 'Berita',
      calendar: 'Kalender'
    },

    // Market heatmap
    heatmap: {
      list: 'Daftar',
      grid: 'Heatmap',
      short: '24J',
      change: 'Perubahan 24J'
    },

    // Economic calendar
    calendar: {
      note: 'Kalender disediakan oleh TradingView'
    },

    // Navigasi bawah (mobile)
    nav: {
      menu: 'Menu',
      chart: 'Grafik',
      metrics: 'Metrik',
      chat: 'Chat',
      alerts: 'Alert',
      trading: 'Trading',
      backToTrading: 'Kembali ke Trading'
    },

    // Halaman tidak ditemukan (404)
    notFound: {
      code: '404',
      title: 'Halaman tidak ditemukan',
      message: 'Halaman yang Anda cari tidak ada atau sudah dipindahkan.',
      cta: 'Kembali ke beranda'
    },

    // Auth (Supabase)
    auth: {
      tagline: 'Analisis pasar pribadi Anda',
      login: 'Masuk',
      signup: 'Daftar',
      email: 'Email',
      password: 'Kata Sandi',
      emailPlaceholder: 'nama@contoh.com',
      passwordPlaceholder: 'Minimal 6 karakter',
      submitLogin: 'Masuk',
      submitSignup: 'Buat Akun',
      working: 'Mohon tunggu...',
      showPassword: 'Tampilkan kata sandi',
      hidePassword: 'Sembunyikan kata sandi',
      logout: 'Keluar',
      signedInAs: 'Masuk sebagai',
      language: 'Ganti bahasa',
      check_email: 'Akun dibuat! Silakan verifikasi email Anda, lalu masuk.',
      protected: 'Dilindungi oleh Supabase Auth',
      forgot: 'Lupa kata sandi?',
      resetTitle: 'Atur ulang kata sandi Anda',
      newpassTitle: 'Masukkan kata sandi baru',
      sendReset: 'Kirim tautan reset',
      savePassword: 'Simpan kata sandi',
      backToLogin: 'Kembali ke halaman masuk',
      newPassword: 'Kata sandi baru',
      reset_sent: 'Tautan reset sudah dikirim. Silakan periksa kotak masuk Anda.',
      password_updated: 'Kata sandi diperbarui. Membuka dasbor…',
      errors: {
        invalid_credentials: 'Email atau kata sandi salah.',
        email_not_confirmed: 'Email belum diverifikasi. Silakan periksa kotak masuk Anda.',
        user_exists: 'Akun dengan email ini sudah ada. Silakan masuk.',
        weak_password: 'Kata sandi terlalu lemah (minimal 6 karakter).',
        rate_limit: 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.',
        invalid_email: 'Format email tidak valid.',
        network: 'Tidak ada koneksi internet. Coba lagi.',
        unknown: 'Terjadi kesalahan tak terduga. Coba lagi.'
      }
    },

    // Affiliate
    affiliate: {
      title: 'Program Afiliasi',
      subtitle: 'Undang teman, kumpulkan ganjaran berperingkat.',
      yourLink: 'Tautan undangan Anda',
      copy: 'Salin Tautan',
      copied: 'Tersalin!',
      code: 'Kode',
      invites: 'Teman diundang',
      signups: 'Sign Up',
      topups: 'Top-Up',
      topupProgress: 'Kemajuan Top-Up',
      foundingUnlock: 'Jemput 10 rakan yang membuat Top-Up untuk membuka Lencana Founding Affiliate (Hanya 100 tempat di seluruh dunia).',
      foundingAffiliate: 'Founding Affiliate',
      credits: 'Kredit',
      rewardsTitle: 'Ganjaran Anda',
      rewardSignupAmount: '+10',
      rewardSignupText: 'Kredit apabila rakan anda mendaftar.',
      rewardTopupAmount: '+90',
      rewardTopupText: 'Kredit apabila rakan anda membuat Top-Up pertama.',
      rewardCommissionAmount: '$5',
      rewardCommissionText: 'Komisen Tunai apabila rakan anda Top-Up $50 atau lebih.',
      rewardInfo: 'Ganjaran dikreditkan secara automatik selepas rakan anda mendaftar dan membuat Top-Up pertama.',
      loading: 'Memuat...',
      error: 'Gagal memuat statistik. Coba lagi.',
      close: 'Tutup'
    },

    // Landing page (publik)
    landing: {
      nav: {
        features: 'Fitur',
        pricing: 'Harga',
        affiliate: 'Afiliasi',
        login: 'Masuk',
        getStarted: 'Mulai Sekarang',
        dashboard: 'Ke Dasbor'
      },
      invited: 'Anda diundang! Dapatkan 50 kredit gratis.',
      hero: {
        tagline: 'Kecerdasan Pasar Berbasis AI',
        title: 'Signal, not noise.',
        subtitle: 'Terminal intelijen pribadi untuk trader serius. Data real-time, analisis teknikal, dan insight AI untuk Kripto, Emas, dan Perak.',
        cta: 'Mulai Gratis',
        ctaInvited: 'Klaim 50 Kredit & Mulai',
        secondary: 'Lihat fitur',
        live: 'LIVE',
        delayed: 'DELAYED',
        loading: 'memuat data…',
        unavailable: 'data tidak tersedia',
        source: 'Sumber: Binance · PAXG/USDT',
        updatedAt: 'diperbarui {{time}}'
      },
      stats: {
        assets: '20 aset',
        assetsLabel: 'Kripto, emas & perak',
        live: 'Live',
        liveLabel: 'Umpan data pasar',
        scan: '24/7',
        scanLabel: 'Pemindaian pola AI'
      },
      features: {
        eyebrow: 'Fitur',
        title: 'Dibangun untuk fokus.',
        subtitle: 'Semua yang Anda butuhkan untuk membaca pasar — tanpa yang berlebihan.',
        ai: {
          title: 'Analisis AI',
          desc: 'Tanya terminal tentang kondisi pasar dan dapatkan jawaban berdasarkan data harga langsung, bukan komentar generik.'
        },
        radar: {
          title: 'Alert Radar',
          desc: 'Deteksi pola otomatis — breakout, persilangan MACD, RSI ekstrem — dipindai di seluruh aset setiap 30 detik.'
        },
        metrics: {
          title: 'Metrik Langsung',
          desc: 'RSI, MACD, rata-rata bergerak dan volume, dihitung ulang secara langsung untuk 16 aset pada setiap timeframe.'
        }
      },
      pricing: {
        eyebrow: 'Harga',
        title: 'Mulai gratis. Tetap pribadi.',
        subtitle: 'Akses awal gratis selama kami menyiapkan paket berbayar.',
        freeTitle: 'Akses Awal',
        freePrice: 'Gratis',
        freeDesc: 'Dasbor penuh, tanpa kartu kredit.',
        freeCta: 'Mulai Gratis',
        proTitle: 'Pro',
        proPrice: 'Segera hadir',
        proDesc: 'AI tanpa batas, alert prioritas, dan banyak lagi.',
        proCta: 'Gabung daftar tunggu',
        note: 'Tanpa kartu kredit. Data Anda tetap milik Anda.',
        currencyNote: 'Harga dalam USD'
      },
      affiliate: {
        eyebrow: 'Afiliasi',
        title: 'Kongsi signal. Kumpul ganjaran.',
        desc: 'Bagikan pautan unik Anda. Setiap peringkat membuka ganjaran yang lebih besar — kredit untuk Anda dan rakan Anda.',
        rewardSignupAmount: '+10',
        rewardSignupText: 'Kredit apabila rakan Anda mendaftar.',
        rewardTopupAmount: '+90',
        rewardTopupText: 'Kredit apabila rakan Anda membuat Top-Up pertama.',
        rewardCommissionAmount: '$5',
        rewardCommissionText: 'Komisen Tunai apabila rakan Anda Top-Up $50 atau lebih.',
        perk1: 'Tautan referral unik di setiap akun',
        perk2: 'Kredit automatik pada pendaftaran & Top-Up pertama',
        perk3: 'Komisen tunai untuk Top-Up $50+',
        cta: 'Mulai Jemput Rakan',
        note: 'Ganjaran dikreditkan secara automatik ke akun Anda.'
      },
      footer: {
        tagline: 'Intelijen pasar pribadi.',
        product: 'Produk',
        account: 'Akun',
        disclaimer: 'Peringatan risiko: Perdagangan kripto, emas dan perak melibatkan risiko kerugian yang besar. BlackVant menyediakan alat analisis, bukan nasihat keuangan.',
        rights: 'Hak cipta dilindungi.',
        privacy: 'Privasi',
        terms: 'Ketentuan',
        contact: 'Hubungi'
      }
    },

    // Treasury (4 dompet)
    treasury: {
      title: 'Treasury',
      subtitle: 'Empat dompet. Satu buku catatan.',
      back: 'Kembali ke dasbor',
      loading: 'Memuat dompet...',
      primary: 'Utama',
      totalCredits: 'Total kredit',
      unit: { credit: 'kredit', usd: 'USD' },
      topup: {
        title: 'Tambah Kredit',
        subtitle: 'Pembayaran kripto melalui NOWPayments',
        cta: 'Tambah Kredit',
        select: 'Pilih',
        working: 'Membuat invoice…',
        note: 'Anda akan diarahkan ke NOWPayments. Kredit ditambahkan ke VANT Reserve setelah pembayaran terverifikasi.',
        error: 'Gagal membuat invoice. Silakan coba lagi.',
        success: 'Pembayaran diterima — kredit akan muncul di VANT Reserve setelah diverifikasi.',
        cancel: 'Pembayaran dibatalkan.',
        close: 'Tutup'
      },
      wallets: {
        vant_reserve: { name: 'VANT Reserve', desc: 'Kredit top-up (tidak dapat ditukar menjadi tunai)' },
        core_node: { name: 'Core Node', desc: 'Kredit utama & bonus sambutan', note: 'Kredit Core Node hanya untuk penggunaan AI.' },
        alpha_vault: { name: 'Alpha Vault', desc: 'Dialokasikan untuk auto-trade' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Komisi tunai (USD)' }
      },
      transfer: {
        title: 'Pindahkan kredit',
        desc: 'VANT Reserve → Core Node / Alpha Vault · Alpha Vault → VANT Reserve. Core Node tidak dapat dipindahkan.',
        from: 'Dari',
        to: 'Ke',
        quickCore: 'Ke Core',
        quickAlpha: 'Ke Alpha',
        withdraw: 'Tarik ke VANT Reserve',
        noTarget: 'Tidak ada pilihan',
        toAlpha: 'Core → Alpha',
        toCore: 'Alpha → Core',
        amount: 'Jumlah',
        max: 'Maks',
        available: 'Tersedia: {{value}} kredit',
        submit: 'Pindahkan',
        working: 'Memproses...',
        success: 'Pemindahan berhasil.',
        note: 'Setiap pergerakan dicatat di ledger oleh server — bukan di frontend.'
      },
      ledger: {
        title: 'Buku catatan',
        empty: 'Belum ada transaksi.',
        types: {
          welcome_bonus: 'Bonus sambutan',
          affiliate_bonus: 'Bonus afiliasi',
          affiliate_signup: 'Bonus pendaftaran afiliasi',
          affiliate_topup_bonus: 'Bonus top-up pertama',
          affiliate_cash_commission: 'Komisen tunai afiliasi',
          ai_chat: 'Penggunaan AI',
          transfer_in: 'Transfer masuk',
          transfer_out: 'Transfer keluar',
          topup: 'Top-up',
          commission: 'Komisi',
          adjustment: 'Penyesuaian'
        }
      },
      errors: {
        insufficient_funds: 'Saldo tidak mencukupi.',
        invalid_amount: 'Jumlah tidak valid.',
        transfer_not_allowed: 'Pemindahan ini tidak diizinkan.',
        not_authenticated: 'Sesi berakhir. Silakan masuk kembali.',
        treasury_not_found: 'Dompet tidak ditemukan.',
        network: 'Tidak ada koneksi. Coba lagi.',
        unknown: 'Terjadi kesalahan tak terduga. Coba lagi.'
      }
    },

    // Alpha Vault (simulasi auto-trade)
    alphaVault: {
      title: 'Alpha Vault',
      subtitle: 'Simulasi auto-trade dengan data pasar langsung.',
      back: 'Kembali ke Treasury',
      loading: 'Memuat bot...',
      available: 'Tersedia untuk alokasi',
      livePrice: 'Harga langsung',
      status: 'Status',
      running: 'Berjalan',
      idle: 'Siap',
      active: 'Bot aktif',
      started: 'Mulai',
      stop: 'Hentikan & selesaikan',
      stopping: 'Menyelesaikan...',
      allocated: 'Modal',
      entry: 'Harga masuk',
      live: 'Harga langsung',
      pnl: 'P&L saat ini',
      estFee: 'Perkiraan performance fee (20% keuntungan): {{value}} kredit',
      asset: 'Pasar',
      amount: 'Alokasikan kredit',
      max: 'Maks',
      start: 'Mulai bot',
      starting: 'Memulai...',
      note: 'Kredit dikunci dari Alpha Vault selama bot berjalan. Ini simulasi — tidak ada order sebenarnya yang dikirim.',
      open: 'Buka Auto-Trade',
      settled: 'Bot diselesaikan',
      settledPnl: 'P&L',
      settledFee: 'Performance fee',
      settledReturned: 'Dikembalikan ke vault',
      close: 'Tutup',
      noBalance: 'Pindahkan kredit ke Alpha Vault dari Treasury terlebih dahulu.',
      strategies: {
        safe_haven: { name: 'Safe Haven', desc: 'Risiko rendah. Alokasi konservatif pada BTC/ETH dengan kontrol ketat.' },
        momentum_scalper: { name: 'Momentum Scalper', desc: 'Risiko sedang. Mengikuti momentum jangka pendek dengan masuk/keluar cepat.' },
        degen_alpha: { name: 'Degen Alpha', desc: 'Risiko tinggi. Eksposur agresif untuk potensi maksimum — dan drawdown.' }
      },
      risk: { low: 'Risiko rendah', medium: 'Risiko sedang', high: 'Risiko tinggi' },
      errors: {
        bot_already_active: 'Satu bot sudah berjalan.',
        insufficient_funds: 'Kredit tidak cukup di Alpha Vault.',
        invalid_amount: 'Jumlah tidak valid.',
        invalid_price: 'Gagal mendapatkan harga pasar yang valid.',
        invalid_strategy: 'Strategi tidak valid.',
        invalid_asset: 'Pasar tidak valid.',
        no_active_bot: 'Tidak ada bot aktif.',
        not_authenticated: 'Sesi berakhir. Silakan masuk kembali.',
        treasury_not_found: 'Treasury tidak ditemukan.',
        network: 'Tidak ada koneksi. Coba lagi.',
        unknown: 'Terjadi kesalahan tak terduga. Coba lagi.'
      }
    },

    // Radar AI
    radar: {
      title: 'BlackVant Radar',
      empty: 'Tidak ada alert saat ini',
      scanning: 'Memindai...',
      paused: 'Dijeda',
      scanNow: 'Pindai sekarang',
      pause: 'Jeda',
      resume: 'Lanjutkan',
      acknowledge: 'Konfirmasi',
      acknowledged: 'Dikonfirmasi',
      discuss: 'Diskusikan',
      discussed: 'Didiskusikan',
      alertCount: '{{count}} alert',
      priority: {
        low: 'Rendah',
        medium: 'Sedang',
        high: 'Tinggi',
        critical: 'Kritis'
      },
      alert: {
        rsi_overbought: 'RSI Terlalu Tinggi ({{value}})',
        rsi_oversold: 'RSI Terlalu Rendah ({{value}})',
        macd_cross_up: 'MACD Cross Up ({{value}})',
        macd_cross_down: 'MACD Cross Down ({{value}})',
        golden_cross: 'Golden Cross',
        death_cross: 'Death Cross',
        volume_spike: 'Lonjakan Volume ({{value}}x)',
        breakout: 'Breakout pada {{value}}',
        breakdown: 'Breakdown pada {{value}}'
      }
    },

    // Chatbot AI
    chat: {
      title: 'BlackVant Chat',
      empty: 'Tanya apa saja tentang pasar, indikator, alert Radar, atau berita terbaru.',
      placeholder: 'Ketik pesan…',
      send: 'Kirim',
      stop: 'Hentikan',
      clear: 'Kosongkan percakapan',
      thinking: 'Sedang berpikir…',
      you: 'Anda',
      assistant: 'AI',
      suggestion1: 'Ringkas kondisi pasar saat ini',
      suggestion2: 'Jelaskan alert Radar terbaru',
      suggestion3: 'Bagaimana sentimen berita terbaru?',
      insufficientCredits: 'Sisa kredit Core Node Anda tidak mencukupi. Silakan pindahkan kredit dari VANT Reserve di Treasury.'
    },

    // Timeframe selector
    timeframe: {
      '1m': '1 Menit',
      '5m': '5 Menit',
      '15m': '15 Menit',
      '1h': '1 Jam',
      '4h': '4 Jam',
      '1d': '1 Hari'
    },

    // Asset names
    assets: {
      XAUUSD: 'Emas (XAU/USD)',
      XAGUSD: 'Perak (XAG/USD)',
      XPTUSD: 'Platinum (XPT/USD)',
      XPDUSD: 'Paladium (XPD/USD)',
      COPPERUSD: 'Tembaga (CU/USD)',
      WTIUSD: 'Minyak Mentah WTI (WTI/USD)',
      BRENTUSD: 'Minyak Mentah Brent (Brent/USD)',
      NATGASUSD: 'Gas Alam (NG/USD)',
      USDBRLUSD: 'Real Brasil (USD/BRL)',
      SPYUSD: 'Indeks S&P 500 (SPY/USD)',
      QQQUSD: 'Indeks Nasdaq 100 (QQQ/USD)',
      NVDAUSD: 'NVIDIA Corp (NVDA/USD)',
      BTCUSD: 'Bitcoin (BTC/USD)',
      ETHUSD: 'Ethereum (ETH/USD)',
      SOLUSD: 'Solana (SOL/USD)',
      BNBUSD: 'BNB (BNB/USD)',
      XRPUSD: 'Ripple (XRP/USD)',
      ADAUSD: 'Cardano (ADA/USD)',
      DOGEUSD: 'Dogecoin (DOGE/USD)',
      LINKUSD: 'Chainlink (LINK/USD)'
    },

    // Trading signals
    signals: {
      BUY: 'BELI',
      SELL: 'JUAL',
      NEUTRAL: 'NETRAL',
      bullish: 'Bullish',
      bearish: 'Bearish',
      neutral: 'Netral'
    },

    // AI Panel
    aiPanel: {
      brand: 'BlackVant AI',
      title: 'Analisis AI',
      confidence: 'Keyakinan',
      sentiment: 'Sentimen',
      score: 'Skor',
      summary: 'Ringkasan',
      lastUpdate: 'Pembaruan terakhir',
      summaryText: {
        bullish: 'Bias bullish: momentum dan tren mendukung kenaikan.',
        bearish: 'Bias bearish: momentum dan tren mendukung penurunan.',
        neutral: 'Bias netral: pasar tanpa arah yang jelas.'
      }
    },

    // Metrics Table
    metrics: {
      title: 'Metrik Teknikal',
      rsi: 'RSI',
      macd: 'MACD',
      macdSignal: 'Sinyal MACD',
      ma20: 'MA 20',
      ma50: 'MA 50',
      volume: 'Volume',
      status: {
        overbought: 'Jenuh Beli',
        oversold: 'Jenuh Jual',
        neutral: 'Netral',
        bullish: 'Bullish',
        bearish: 'Bearish',
        above: 'Di Atas',
        below: 'Di Bawah',
        high: 'Tinggi',
        low: 'Rendah',
        normal: 'Normal'
      }
    },

    // Prediction Log
    predictions: {
      title: 'Riwayat Prediksi',
      symbol: 'Aset',
      direction: 'Arah',
      confidence: 'Keyakinan',
      entryPrice: 'Harga Masuk',
      createdAt: 'Dibuat',
      result: 'Hasil',
      pnl: 'P&L',
      status: {
        WIN: 'MENANG',
        LOSS: 'KALAH',
        PENDING: 'MENUNGGU'
      }
    },

    // Common terms
    common: {
      loading: 'Memuat...',
      error: 'Terjadi kesalahan',
      success: 'Berhasil',
      price: 'Harga',
      time: 'Waktu',
      date: 'Tanggal',
      high: 'Tertinggi',
      low: 'Terendah',
      close: 'Tutup',
      open: 'Buka'
    },

    // News section
    news: {
      title: 'BlackVant News',
      noNews: 'Tidak ada berita tersedia',
      sentiment: 'Sentimen',
      relatedTo: 'Terkait dengan',
      minutesAgo: 'menit lalu',
      hoursAgo: 'jam lalu',
      daysAgo: 'hari lalu',
      source: 'Sumber',
      bloomberg: 'Bloomberg',
      finnhub: 'Finnhub',
      cointelegraph: 'Cointelegraph',
      coindesk: 'CoinDesk',
      other: 'Lainnya',
      positive: 'Positif',
      negative: 'Negatif',
      neutral: 'Netral',
      error: 'Berita tidak dapat dimuat',
      retry: 'Coba lagi'
    }
};

const en = {
    // App metadata
    app: {
      title: 'Blackvant',
      description: 'AI-powered market analysis dashboard for gold, silver, and crypto'
    },
    
    // Navigation & Header
    header: {
      title: 'Blackvant',
      search: 'Search assets...',
      refresh: 'Refresh',
      live: 'LIVE',
      offline: 'OFFLINE',
      connection: {
        connected: 'Live',
        connecting: 'Connecting...',
        disconnected: 'Disconnected',
        error: 'Connection error'
      }
    },

    // Sidebar
    sidebar: {
      watchlist: 'Watchlist'
    },

    // Right tabs
    tabs: {
      ai: 'AI Analysis',
      radar: 'Radar',
      chat: 'AI Chat',
      news: 'News',
      calendar: 'Calendar'
    },

    // Market heatmap
    heatmap: {
      list: 'List',
      grid: 'Heatmap',
      short: '24H',
      change: '24H change'
    },

    // Economic calendar
    calendar: {
      note: 'Calendar provided by TradingView'
    },

    // Bottom navigation (mobile)
    nav: {
      menu: 'Menu',
      chart: 'Chart',
      metrics: 'Metrics',
      chat: 'Chat',
      alerts: 'Alerts',
      trading: 'Trading',
      backToTrading: 'Back to Trading'
    },

    // 404 — page not found
    notFound: {
      code: '404',
      title: 'Page not found',
      message: 'The page you are looking for does not exist or has been moved.',
      cta: 'Back to home'
    },

    // Auth (Supabase)
    auth: {
      tagline: 'Your personal market analysis',
      login: 'Sign In',
      signup: 'Sign Up',
      email: 'Email',
      password: 'Password',
      emailPlaceholder: 'name@example.com',
      passwordPlaceholder: 'At least 6 characters',
      submitLogin: 'Sign In',
      submitSignup: 'Create Account',
      working: 'Please wait...',
      showPassword: 'Show password',
      hidePassword: 'Hide password',
      logout: 'Sign Out',
      signedInAs: 'Signed in as',
      language: 'Change language',
      check_email: 'Account created! Please confirm your email, then sign in.',
      protected: 'Protected by Supabase Auth',
      forgot: 'Forgot your password?',
      resetTitle: 'Reset your password',
      newpassTitle: 'Set a new password',
      sendReset: 'Send reset link',
      savePassword: 'Save password',
      backToLogin: 'Back to sign in',
      newPassword: 'New password',
      reset_sent: 'Reset link sent. Please check your inbox.',
      password_updated: 'Password updated. Opening your dashboard…',
      errors: {
        invalid_credentials: 'Incorrect email or password.',
        email_not_confirmed: 'Email not confirmed yet. Please check your inbox.',
        user_exists: 'An account with this email already exists. Please sign in.',
        weak_password: 'Password is too weak (minimum 6 characters).',
        rate_limit: 'Too many attempts. Please try again later.',
        invalid_email: 'Invalid email format.',
        network: 'No internet connection. Please try again.',
        unknown: 'Unexpected error. Please try again.'
      }
    },

    // Affiliate
    affiliate: {
      title: 'Affiliate Program',
      subtitle: 'Invite friends, unlock tiered rewards.',
      yourLink: 'Your invite link',
      copy: 'Copy Link',
      copied: 'Copied!',
      code: 'Code',
      invites: 'Friends invited',
      signups: 'Sign Up',
      topups: 'Top-Up',
      topupProgress: 'Top-Up Progress',
      foundingUnlock: 'Refer 10 friends who top-up to unlock the Founding Affiliate Badge (Only 100 spots globally).',
      foundingAffiliate: 'Founding Affiliate',
      credits: 'Credits',
      rewardsTitle: 'Your rewards',
      rewardSignupAmount: '+10',
      rewardSignupText: 'credits when your friend signs up.',
      rewardTopupAmount: '+90',
      rewardTopupText: 'credits when your friend makes their first top-up.',
      rewardCommissionAmount: '$5',
      rewardCommissionText: 'cash commission when your friend tops up $50 or more.',
      rewardInfo: 'Rewards are credited automatically after your friend signs up and makes their first top-up.',
      loading: 'Loading...',
      error: 'Failed to load stats. Try again.',
      close: 'Close'
    },

    // Landing page (public)
    landing: {
      nav: {
        features: 'Features',
        pricing: 'Pricing',
        affiliate: 'Affiliate',
        login: 'Log In',
        getStarted: 'Get Started',
        dashboard: 'Go to Dashboard'
      },
      invited: "You've been invited! Get 50 free credits.",
      hero: {
        tagline: 'AI-Powered Market Intelligence',
        title: 'Signal, not noise.',
        subtitle: 'The private intelligence terminal for serious traders. Real-time data, technical analysis, and AI insights for Crypto, Gold, and Silver.',
        cta: 'Start for Free',
        ctaInvited: 'Claim 50 Free Credits & Start',
        secondary: 'Explore features',
        live: 'LIVE',
        delayed: 'DELAYED',
        loading: 'loading data…',
        unavailable: 'data unavailable',
        source: 'Source: Binance · PAXG/USDT',
        updatedAt: 'updated {{time}}'
      },
      stats: {
        assets: '20 assets',
        assetsLabel: 'Crypto, gold & silver',
        live: 'Live',
        liveLabel: 'Market data feed',
        scan: '24/7',
        scanLabel: 'AI pattern scan'
      },
      features: {
        eyebrow: 'Features',
        title: 'Built for focus.',
        subtitle: 'Everything you need to read the market — nothing you don’t.',
        ai: {
          title: 'AI Analysis',
          desc: 'Ask the terminal about market conditions and get answers grounded in live price data, not generic commentary.'
        },
        radar: {
          title: 'Radar Alerts',
          desc: 'Automatic pattern detection — breakouts, MACD crosses, RSI extremes — scanned across all assets every 30 seconds.'
        },
        metrics: {
          title: 'Live Metrics',
          desc: 'RSI, MACD, moving averages and volume, recalculated in real time for 16 assets on every timeframe.'
        }
      },
      pricing: {
        eyebrow: 'Pricing',
        title: 'Start free. Stay private.',
        subtitle: 'Early access is free while we finish the paid tiers.',
        freeTitle: 'Early Access',
        freePrice: 'Free',
        freeDesc: 'Full dashboard, no card required.',
        freeCta: 'Start for Free',
        proTitle: 'Pro',
        proPrice: 'Coming soon',
        proDesc: 'Unlimited AI, priority alerts, and more.',
        proCta: 'Join the waitlist',
        note: 'No credit card required. Your data stays yours.',
        currencyNote: 'Prices in USD'
      },
      affiliate: {
        eyebrow: 'Affiliate',
        title: 'Share the signal. Earn tiered rewards.',
        desc: 'Share your unique invite link. Every milestone unlocks a bigger reward — credits for you and your friend.',
        rewardSignupAmount: '+10',
        rewardSignupText: 'credits when your friend signs up.',
        rewardTopupAmount: '+90',
        rewardTopupText: 'credits when your friend makes their first top-up.',
        rewardCommissionAmount: '$5',
        rewardCommissionText: 'cash commission when your friend tops up $50 or more.',
        perk1: 'Unique referral link on every account',
        perk2: 'Automatic credits on signup & first top-up',
        perk3: 'Cash commission on top-ups of $50+',
        cta: 'Start Inviting',
        note: 'Rewards are credited automatically to your account.'
      },
      footer: {
        tagline: 'Private market intelligence.',
        product: 'Product',
        account: 'Account',
        disclaimer: 'Risk warning: Trading crypto, gold and silver involves substantial risk of loss. BlackVant provides analysis tools, not financial advice.',
        rights: 'All rights reserved.',
        privacy: 'Privacy',
        terms: 'Terms',
        contact: 'Contact'
      }
    },

    // Treasury (4 wallets)
    treasury: {
      title: 'Treasury',
      subtitle: 'Four wallets. One ledger.',
      back: 'Back to dashboard',
      loading: 'Loading wallets...',
      primary: 'Primary',
      totalCredits: 'Total credits',
      unit: { credit: 'credits', usd: 'USD' },
      topup: {
        title: 'Top Up Credits',
        subtitle: 'Crypto payment via NOWPayments',
        cta: 'Top Up',
        select: 'Select',
        working: 'Creating invoice…',
        note: 'You will be redirected to NOWPayments. Credits are added to VANT Reserve after the payment is confirmed.',
        error: 'Could not create the invoice. Please try again.',
        success: 'Payment received — credits will appear in VANT Reserve after confirmation.',
        cancel: 'Payment cancelled.',
        close: 'Close'
      },
      wallets: {
        vant_reserve: { name: 'VANT Reserve', desc: 'Top-up credits (cannot be converted to cash)' },
        core_node: { name: 'Core Node', desc: 'Main credits & welcome bonus', note: 'Core Node credits are for AI usage only.' },
        alpha_vault: { name: 'Alpha Vault', desc: 'Allocated for auto-trade' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Cash commissions (USD)' }
      },
      transfer: {
        title: 'Transfer credits',
        desc: 'VANT Reserve → Core Node / Alpha Vault · Alpha Vault → VANT Reserve. Core Node cannot be transferred.',
        from: 'From',
        to: 'To',
        quickCore: 'To Core',
        quickAlpha: 'To Alpha',
        withdraw: 'Withdraw to VANT Reserve',
        noTarget: 'No options',
        toAlpha: 'Core → Alpha',
        toCore: 'Alpha → Core',
        amount: 'Amount',
        max: 'Max',
        available: 'Available: {{value}} credits',
        submit: 'Transfer',
        working: 'Processing...',
        success: 'Transfer successful.',
        note: 'Every movement is recorded in the ledger by the server — never in the frontend.'
      },
      ledger: {
        title: 'Ledger',
        empty: 'No transactions yet.',
        types: {
          welcome_bonus: 'Welcome bonus',
          affiliate_bonus: 'Affiliate bonus',
          affiliate_signup: 'Affiliate sign-up reward',
          affiliate_topup_bonus: 'Affiliate first top-up bonus',
          affiliate_cash_commission: 'Affiliate cash commission',
          ai_chat: 'AI usage',
          transfer_in: 'Transfer in',
          transfer_out: 'Transfer out',
          topup: 'Top-up',
          commission: 'Commission',
          adjustment: 'Adjustment'
        }
      },
      errors: {
        insufficient_funds: 'Insufficient balance.',
        invalid_amount: 'Invalid amount.',
        transfer_not_allowed: 'This transfer is not allowed.',
        not_authenticated: 'Session expired. Please sign in again.',
        treasury_not_found: 'Wallet not found.',
        network: 'No connection. Try again.',
        unknown: 'Unexpected error. Try again.'
      }
    },

    // Alpha Vault (auto-trade simulation)
    alphaVault: {
      title: 'Alpha Vault',
      subtitle: 'Auto-trade simulation with live market data.',
      back: 'Back to Treasury',
      loading: 'Loading bot...',
      available: 'Available to allocate',
      livePrice: 'Live price',
      status: 'Status',
      running: 'Running',
      idle: 'Idle',
      active: 'Bot active',
      started: 'Started',
      stop: 'Stop & settle',
      stopping: 'Settling...',
      allocated: 'Allocated',
      entry: 'Entry price',
      live: 'Live price',
      pnl: 'Unrealised P&L',
      estFee: 'Estimated performance fee (20% of profit): {{value}} credits',
      asset: 'Market',
      amount: 'Allocate credits',
      max: 'Max',
      start: 'Start bot',
      starting: 'Starting...',
      note: 'Credits are locked from Alpha Vault while the bot runs. This is a simulation — no real orders are placed.',
      open: 'Open Auto-Trade',
      settled: 'Bot settled',
      settledPnl: 'P&L',
      settledFee: 'Performance fee',
      settledReturned: 'Returned to vault',
      close: 'Close',
      noBalance: 'Move credits into Alpha Vault from Treasury first.',
      strategies: {
        safe_haven: { name: 'Safe Haven', desc: 'Low risk. Conservative BTC/ETH allocation with tight controls.' },
        momentum_scalper: { name: 'Momentum Scalper', desc: 'Medium risk. Rides short-term momentum with fast entries and exits.' },
        degen_alpha: { name: 'Degen Alpha', desc: 'High risk. Aggressive exposure for maximum upside — and drawdowns.' }
      },
      risk: { low: 'Low risk', medium: 'Medium risk', high: 'High risk' },
      errors: {
        bot_already_active: 'A bot is already running.',
        insufficient_funds: 'Not enough credits in Alpha Vault.',
        invalid_amount: 'Invalid amount.',
        invalid_price: 'Could not fetch a valid market price.',
        invalid_strategy: 'Invalid strategy.',
        invalid_asset: 'Invalid market.',
        no_active_bot: 'No active bot.',
        not_authenticated: 'Session expired. Please sign in again.',
        treasury_not_found: 'Treasury not found.',
        network: 'No connection. Try again.',
        unknown: 'Unexpected error. Try again.'
      }
    },

    // Radar AI
    radar: {
      title: 'BlackVant Radar',
      empty: 'No alerts at the moment',
      scanning: 'Scanning...',
      paused: 'Paused',
      scanNow: 'Scan now',
      pause: 'Pause',
      resume: 'Resume',
      acknowledge: 'Acknowledge',
      acknowledged: 'Acknowledged',
      discuss: 'Discuss',
      discussed: 'Discussed',
      alertCount: '{{count}} alerts',
      priority: {
        low: 'Low',
        medium: 'Medium',
        high: 'High',
        critical: 'Critical'
      },
      alert: {
        rsi_overbought: 'RSI Overbought ({{value}})',
        rsi_oversold: 'RSI Oversold ({{value}})',
        macd_cross_up: 'MACD Cross Up ({{value}})',
        macd_cross_down: 'MACD Cross Down ({{value}})',
        golden_cross: 'Golden Cross',
        death_cross: 'Death Cross',
        volume_spike: 'Volume Spike ({{value}}x)',
        breakout: 'Breakout at {{value}}',
        breakdown: 'Breakdown at {{value}}'
      }
    },

    // AI Chatbot
    chat: {
      title: 'BlackVant Chat',
      empty: 'Ask anything about the market, indicators, Radar alerts, or recent news.',
      placeholder: 'Type a message…',
      send: 'Send',
      stop: 'Stop',
      clear: 'Clear conversation',
      thinking: 'Thinking…',
      you: 'You',
      assistant: 'AI',
      suggestion1: 'Summarise the current market conditions',
      suggestion2: 'Explain the latest Radar alerts',
      suggestion3: 'What is the recent news sentiment?',
      insufficientCredits: 'Your Core Node credits are insufficient. Please move credits from VANT Reserve in Treasury.'
    },
    
    // Timeframe selector
    timeframe: {
      '1m': '1 Minute',
      '5m': '5 Minutes',
      '15m': '15 Minutes',
      '1h': '1 Hour',
      '4h': '4 Hours',
      '1d': '1 Day'
    },
    
    // Asset names
    assets: {
      XAUUSD: 'Gold (XAU/USD)',
      XAGUSD: 'Silver (XAG/USD)',
      XPTUSD: 'Platinum (XPT/USD)',
      XPDUSD: 'Palladium (XPD/USD)',
      COPPERUSD: 'Copper (CU/USD)',
      WTIUSD: 'WTI Crude Oil (WTI/USD)',
      BRENTUSD: 'Brent Crude Oil (Brent/USD)',
      NATGASUSD: 'Natural Gas (NG/USD)',
      USDBRLUSD: 'USD/BRL (Brazilian Real)',
      SPYUSD: 'S&P 500 Index (SPY/USD)',
      QQQUSD: 'Nasdaq 100 (QQQ/USD)',
      NVDAUSD: 'NVIDIA Corp (NVDA/USD)',
      BTCUSD: 'Bitcoin (BTC/USD)',
      ETHUSD: 'Ethereum (ETH/USD)',
      SOLUSD: 'Solana (SOL/USD)',
      BNBUSD: 'BNB (BNB/USD)',
      XRPUSD: 'Ripple (XRP/USD)',
      ADAUSD: 'Cardano (ADA/USD)',
      DOGEUSD: 'Dogecoin (DOGE/USD)',
      LINKUSD: 'Chainlink (LINK/USD)'
    },
    
    // Trading signals
    signals: {
      BUY: 'BUY',
      SELL: 'SELL',
      NEUTRAL: 'NEUTRAL',
      bullish: 'Bullish',
      bearish: 'Bearish',
      neutral: 'Neutral'
    },
    
    // AI Panel
    aiPanel: {
      brand: 'BlackVant AI',
      title: 'AI Analysis',
      confidence: 'Confidence',
      sentiment: 'Sentiment',
      score: 'Score',
      summary: 'Summary',
      lastUpdate: 'Last update',
      summaryText: {
        bullish: 'Bullish bias: momentum and trend favor upside.',
        bearish: 'Bearish bias: momentum and trend favor downside.',
        neutral: 'Neutral bias: no clear market direction.'
      }
    },
    
    // Metrics Table
    metrics: {
      title: 'Technical Metrics',
      rsi: 'RSI',
      macd: 'MACD',
      macdSignal: 'MACD Signal',
      ma20: 'MA 20',
      ma50: 'MA 50',
      volume: 'Volume',
      status: {
        overbought: 'Overbought',
        oversold: 'Oversold',
        neutral: 'Neutral',
        bullish: 'Bullish',
        bearish: 'Bearish',
        above: 'Above',
        below: 'Below',
        high: 'High',
        low: 'Low',
        normal: 'Normal'
      }
    },
    
    // Prediction Log
    predictions: {
      title: 'Prediction History',
      symbol: 'Asset',
      direction: 'Direction',
      confidence: 'Confidence',
      entryPrice: 'Entry Price',
      createdAt: 'Created',
      result: 'Result',
      pnl: 'P&L',
      status: {
        WIN: 'WIN',
        LOSS: 'LOSS',
        PENDING: 'PENDING'
      }
    },
    
    // Common terms
    common: {
      loading: 'Loading...',
      error: 'Error occurred',
      success: 'Success',
      price: 'Price',
      time: 'Time',
      date: 'Date',
      high: 'High',
      low: 'Low',
      close: 'Close',
      open: 'Open'
    },
    
    // News section
    news: {
      title: 'BlackVant News',
      noNews: 'No news available',
      sentiment: 'Sentiment',
      relatedTo: 'Related to',
      minutesAgo: 'minutes ago',
      hoursAgo: 'hours ago',
      daysAgo: 'days ago',
      source: 'Source',
      bloomberg: 'Bloomberg',
      finnhub: 'Finnhub',
      cointelegraph: 'Cointelegraph',
      coindesk: 'CoinDesk',
      other: 'Other',
      positive: 'Positive',
      negative: 'Negative',
      neutral: 'Neutral',
      error: 'Failed to load news',
      retry: 'Try again'
    }
};

const zh = { ...en, ...zhOverrides };
const es = { ...en, ...esOverrides };

export const translations = { id, en, zh, es };