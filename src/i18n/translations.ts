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
      description: 'Dashboard analisis pasar berbasis AI untuk emas, perak, dan kripto'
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
        connecting: 'Menyambung...',
        disconnected: 'Terputus',
        error: 'Ralat sambungan'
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
      calendar: 'Kalendar'
    },

    // Market heatmap
    heatmap: {
      list: 'Senarai',
      grid: 'Heatmap',
      change: 'Perubahan 24J'
    },

    // Economic calendar
    calendar: {
      note: 'Kalendar disediakan oleh TradingView'
    },

    // Navigasi bawah (mobile)
    nav: {
      menu: 'Menu',
      chart: 'Carta',
      metrics: 'Metrik',
      chat: 'Chat',
      alerts: 'Alert',
      trading: 'Trading',
      backToTrading: 'Kembali ke Trading'
    },

    // Laman tidak dijumpai (404)
    notFound: {
      code: '404',
      title: 'Halaman tidak dijumpai',
      message: 'Halaman yang anda cari tidak wujud atau telah dipindahkan.',
      cta: 'Kembali ke laman utama'
    },

    // Auth (Supabase)
    auth: {
      tagline: 'Analisis pasaran peribadi anda',
      login: 'Log Masuk',
      signup: 'Daftar',
      email: 'E-mel',
      password: 'Kata Laluan',
      emailPlaceholder: 'nama@contoh.com',
      passwordPlaceholder: 'Minimum 6 aksara',
      submitLogin: 'Log Masuk',
      submitSignup: 'Cipta Akaun',
      working: 'Sila tunggu...',
      showPassword: 'Tunjuk kata laluan',
      hidePassword: 'Sembunyi kata laluan',
      logout: 'Log Keluar',
      signedInAs: 'Log masuk sebagai',
      language: 'Tukar bahasa',
      check_email: 'Akaun dicipta! Sila sahkan e-mel anda, kemudian log masuk.',
      protected: 'Akses dilindungi oleh Supabase Auth',
      forgot: 'Lupa kata laluan?',
      resetTitle: 'Tetapkan semula kata laluan anda',
      newpassTitle: 'Masukkan kata laluan baharu',
      sendReset: 'Hantar pautan reset',
      savePassword: 'Simpan kata laluan',
      backToLogin: 'Kembali ke log masuk',
      newPassword: 'Kata laluan baharu',
      reset_sent: 'Pautan reset telah dihantar. Sila semak peti masuk anda.',
      password_updated: 'Kata laluan dikemas kini. Membuka dashboard…',
      errors: {
        invalid_credentials: 'E-mel atau kata laluan salah.',
        email_not_confirmed: 'E-mel belum disahkan. Sila semak peti masuk anda.',
        user_exists: 'Akaun dengan e-mel ini sudah wujud. Sila log masuk.',
        weak_password: 'Kata laluan terlalu lemah (minimum 6 aksara).',
        rate_limit: 'Terlalu banyak percubaan. Cuba lagi sebentar nanti.',
        invalid_email: 'Format e-mel tidak sah.',
        network: 'Tiada sambungan internet. Cuba lagi.',
        unknown: 'Ralat tidak dijangka. Cuba lagi.'
      }
    },

    // Affiliate
    affiliate: {
      title: 'Program Affiliate',
      subtitle: 'Jemput kawan, kumpul kredit.',
      yourLink: 'Pautan jemputan anda',
      copy: 'Salin Pautan',
      copied: 'Tersalin!',
      code: 'Kod',
      invites: 'Rakan dijemput',
      credits: 'Kredit',
      rewardInfo: 'Anda menerima 500 kredit untuk setiap rakan yang mendaftar melalui pautan anda.',
      loading: 'Memuatkan...',
      error: 'Gagal memuatkan statistik. Cuba lagi.',
      close: 'Tutup'
    },

    // Landing page (awam)
    landing: {
      nav: {
        features: 'Ciri',
        pricing: 'Harga',
        affiliate: 'Affiliate',
        login: 'Log Masuk',
        getStarted: 'Mula Sekarang',
        dashboard: 'Ke Dashboard'
      },
      invited: 'Anda dijemput! Dapatkan 500 kredit percuma.',
      hero: {
        tagline: 'Kecerdasan Pasaran Berkuasa AI',
        title: 'Signal, not noise.',
        subtitle: 'Terminal intelijen peribadi untuk pedagang serius. Data masa nyata, analisis teknikal, dan insight AI untuk Kripto, Emas, dan Perak.',
        cta: 'Mula Percuma',
        ctaInvited: 'Tuntut 500 Kredit & Mula',
        secondary: 'Lihat ciri',
        live: 'LIVE',
        delayed: 'DELAYED',
        loading: 'memuatkan data…',
        unavailable: 'data tidak tersedia',
        source: 'Sumber: Binance · PAXG/USDT',
        updatedAt: 'dikemas kini {{time}}'
      },
      stats: {
        assets: '16 aset',
        assetsLabel: 'Kripto, emas & perak',
        live: 'Live',
        liveLabel: 'Suapan data pasaran',
        scan: '24/7',
        scanLabel: 'Imbasan pola AI'
      },
      features: {
        eyebrow: 'Ciri',
        title: 'Dibina untuk fokus.',
        subtitle: 'Semua yang anda perlu untuk membaca pasaran — tiada yang berlebihan.',
        ai: {
          title: 'Analisis AI',
          desc: 'Tanya terminal tentang kondisi pasaran dan dapatkan jawapan berpandukan data harga langsung, bukan komen generik.'
        },
        radar: {
          title: 'Alert Radar',
          desc: 'Pengesanan pola automatik — breakout, persilangan MACD, RSI ekstrem — diimbas seluruh aset setiap 30 saat.'
        },
        metrics: {
          title: 'Metrik Live',
          desc: 'RSI, MACD, purata bergerak dan volum, dikira semula secara langsung untuk 16 aset pada setiap timeframe.'
        }
      },
      pricing: {
        eyebrow: 'Harga',
        title: 'Mula percuma. Kekal peribadi.',
        subtitle: 'Akses awal adalah percuma sementara kami menyiapkan pelan berbayar.',
        freeTitle: 'Akses Awal',
        freePrice: 'Percuma',
        freeDesc: 'Dashboard penuh, tanpa kad kredit.',
        freeCta: 'Mula Percuma',
        proTitle: 'Pro',
        proPrice: 'Akan datang',
        proDesc: 'AI tanpa had, alert keutamaan, dan banyak lagi.',
        proCta: 'Sertai senarai menunggu',
        note: 'Tiada kad kredit diperlukan. Data anda kekal milik anda.',
        currencyNote: 'Harga dalam USD'
      },
      affiliate: {
        eyebrow: 'Affiliate',
        title: 'Jemput kawan, kumpul kredit.',
        desc: 'Kongsi pautan jemputan peribadi anda. Apabila rakan menyertai, anda dapat 500 kredit — automatik, dipantau dalam dashboard.',
        perk1: 'Pautan referral unik pada setiap akaun',
        perk2: '500 kredit bagi setiap pendaftaran disahkan',
        perk3: 'Pemantauan jemputan & kredit secara langsung',
        cta: 'Ketahui Lanjut'
      },
      footer: {
        tagline: 'Intelijen pasaran peribadi.',
        product: 'Produk',
        account: 'Akaun',
        disclaimer: 'Amaran risiko: Dagangan kripto, emas dan perak melibatkan risiko kerugian yang besar. BlackVant menyediakan alat analisis, bukan nasihat kewangan.',
        rights: 'Hak cipta terpelihara.',
        privacy: 'Privasi',
        terms: 'Terma',
        contact: 'Hubungi'
      }
    },

    // Treasury (4 dompet)
    treasury: {
      title: 'Treasury',
      subtitle: 'Empat dompet. Satu buku rekod.',
      back: 'Kembali ke dashboard',
      loading: 'Memuatkan dompet...',
      primary: 'Utama',
      totalCredits: 'Jumlah kredit',
      unit: { credit: 'kredit' },
      topup: {
        title: 'Tambah Kredit',
        subtitle: 'Bayaran kripto melalui NOWPayments',
        cta: 'Tambah Kredit',
        select: 'Pilih',
        working: 'Mencipta invois…',
        note: 'Anda akan dihalakan ke NOWPayments. Kredit ditambah ke VANT Reserve selepas pembayaran disahkan.',
        error: 'Gagal mencipta invois. Sila cuba lagi.',
        success: 'Pembayaran diterima — kredit akan muncul dalam VANT Reserve selepas disahkan.',
        cancel: 'Pembayaran dibatalkan.',
        close: 'Tutup'
      },
      wallets: {
        vant_reserve: { name: 'VANT Reserve', desc: 'Kredit top-up (tidak boleh ditukar kepada tunai)' },
        core_node: { name: 'Core Node', desc: 'Kredit utama & bonus alu-aluan', note: 'Kredit Core Node hanya untuk penggunaan AI.' },
        alpha_vault: { name: 'Alpha Vault', desc: 'Diperuntukkan untuk auto-trade' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Komisen tunai (USD)' }
      },
      transfer: {
        title: 'Pindah kredit',
        desc: 'VANT Reserve → Core Node / Alpha Vault · Alpha Vault → VANT Reserve. Core Node tidak boleh dipindahkan.',
        from: 'Dari',
        to: 'Ke',
        quickCore: 'Ke Core',
        quickAlpha: 'Ke Alpha',
        withdraw: 'Tarik ke VANT Reserve',
        noTarget: 'Tiada pilihan',
        toAlpha: 'Core → Alpha',
        toCore: 'Alpha → Core',
        amount: 'Jumlah',
        max: 'Maks',
        available: 'Tersedia: {{value}} kredit',
        submit: 'Pindah',
        working: 'Memproses...',
        success: 'Pindahan berjaya.',
        note: 'Setiap pergerakan direkod dalam ledger oleh pelayan — bukan di frontend.'
      },
      ledger: {
        title: 'Buku rekod',
        empty: 'Tiada transaksi lagi.',
        types: {
          welcome_bonus: 'Bonus alu-aluan',
          transfer_in: 'Pindahan masuk',
          transfer_out: 'Pindahan keluar',
          topup: 'Top-up',
          commission: 'Komisen',
          adjustment: 'Pelarasan'
        }
      },
      errors: {
        insufficient_funds: 'Baki tidak mencukupi.',
        invalid_amount: 'Jumlah tidak sah.',
        transfer_not_allowed: 'Pindahan ini tidak dibenarkan.',
        not_authenticated: 'Sesi tamat. Sila log masuk semula.',
        treasury_not_found: 'Dompet tidak dijumpai.',
        network: 'Tiada sambungan. Cuba lagi.',
        unknown: 'Ralat tidak dijangka. Cuba lagi.'
      }
    },

    // Alpha Vault (simulasi auto-trade)
    alphaVault: {
      title: 'Alpha Vault',
      subtitle: 'Simulasi auto-trade dengan data pasaran langsung.',
      back: 'Kembali ke Treasury',
      loading: 'Memuatkan bot...',
      available: 'Tersedia untuk peruntukan',
      livePrice: 'Harga langsung',
      status: 'Status',
      running: 'Berjalan',
      idle: 'Sedia',
      active: 'Bot aktif',
      started: 'Mula',
      stop: 'Hentikan & selesaikan',
      stopping: 'Menyelesaikan...',
      allocated: 'Modal',
      entry: 'Harga masuk',
      live: 'Harga langsung',
      pnl: 'P&L semasa',
      estFee: 'Anggaran performance fee (20% keuntungan): {{value}} kredit',
      asset: 'Pasaran',
      amount: 'Peruntukkan kredit',
      max: 'Maks',
      start: 'Mula bot',
      starting: 'Memulakan...',
      note: 'Kredit dikunci dari Alpha Vault semasa bot berjalan. Ini simulasi — tiada pesanan sebenar dihantar.',
      open: 'Buka Auto-Trade',
      settled: 'Bot diselesaikan',
      settledPnl: 'P&L',
      settledFee: 'Performance fee',
      settledReturned: 'Dipulangkan ke vault',
      close: 'Tutup',
      noBalance: 'Pindahkan kredit ke Alpha Vault dari Treasury dahulu.',
      strategies: {
        safe_haven: { name: 'Safe Haven', desc: 'Risiko rendah. Peruntukan konservatif pada BTC/ETH dengan kawalan ketat.' },
        momentum_scalper: { name: 'Momentum Scalper', desc: 'Risiko sederhana. Mengikut momentum jangka pendek dengan masuk/keluar pantas.' },
        degen_alpha: { name: 'Degen Alpha', desc: 'Risiko tinggi. Pendedahan agresif untuk potensi maksimum — dan drawdown.' }
      },
      risk: { low: 'Risiko rendah', medium: 'Risiko sederhana', high: 'Risiko tinggi' },
      errors: {
        bot_already_active: 'Satu bot sudah berjalan.',
        insufficient_funds: 'Kredit tidak mencukupi dalam Alpha Vault.',
        invalid_amount: 'Jumlah tidak sah.',
        invalid_price: 'Gagal mendapatkan harga pasaran yang sah.',
        invalid_strategy: 'Strategi tidak sah.',
        invalid_asset: 'Pasaran tidak sah.',
        no_active_bot: 'Tiada bot aktif.',
        not_authenticated: 'Sesi tamat. Sila log masuk semula.',
        treasury_not_found: 'Treasury tidak dijumpai.',
        network: 'Tiada sambungan. Cuba lagi.',
        unknown: 'Ralat tidak dijangka. Cuba lagi.'
      }
    },

    // Radar AI
    radar: {
      title: 'BlackVant Radar',
      empty: 'Tiada alert buat masa ini',
      scanning: 'Memindai...',
      paused: 'Dijeda',
      scanNow: 'Pindai sekarang',
      pause: 'Jeda',
      resume: 'Sambung',
      acknowledge: 'Akui',
      acknowledged: 'Diakui',
      discuss: 'Bincang',
      discussed: 'Dibincang',
      alertCount: '{{count}} alert',
      priority: {
        low: 'Rendah',
        medium: 'Sederhana',
        high: 'Tinggi',
        critical: 'Kritikal'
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
      empty: 'Tanya apa-apa tentang pasaran, indikator, alert Radar, atau berita terkini.',
      placeholder: 'Taip mesej…',
      send: 'Hantar',
      stop: 'Henti',
      clear: 'Kosongkan perbualan',
      thinking: 'Sedang berfikir…',
      you: 'Anda',
      assistant: 'AI',
      suggestion1: 'Ringkaskan keadaan pasaran sekarang',
      suggestion2: 'Terangkan alert Radar terkini',
      suggestion3: 'Apa sentimen berita terkini?',
      insufficientCredits: 'Sisa kredit Core Node anda tidak mencukupi. Sila pindahkan kredit dari VANT Reserve di Treasury.'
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
      COPPERUSD: 'Copper (CU/USD)',
      WTIUSD: 'Minyak Mentah WTI (WTI/USD)',
      BRENTUSD: 'Minyak Mentah Brent (Brent/USD)',
      NATGASUSD: 'Gas Asli (NG/USD)',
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
      confidence: 'Kepercayaan',
      sentiment: 'Sentimen',
      score: 'Skor',
      summary: 'Ringkasan',
      lastUpdate: 'Update terakhir',
      summaryText: {
        bullish: 'Bias bullish: momentum dan trend menyokong kenaikan.',
        bearish: 'Bias bearish: momentum dan trend menyokong penurunan.',
        neutral: 'Bias neutral: pasaran tanpa arah yang jelas.'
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
        overbought: 'Terlebih Beli',
        oversold: 'Terlebih Jual',
        neutral: 'Neutral',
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
      confidence: 'Kepercayaan',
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
      other: 'Lain-lain',
      positive: 'Positif',
      negative: 'Negatif',
      neutral: 'Netral',
      error: 'Berita tidak dapat dimuatkan',
      retry: 'Cuba lagi'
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
      subtitle: 'Invite friends, earn credits.',
      yourLink: 'Your invite link',
      copy: 'Copy Link',
      copied: 'Copied!',
      code: 'Code',
      invites: 'Friends invited',
      credits: 'Credits',
      rewardInfo: 'You earn 500 credits for every friend who signs up through your link.',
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
      invited: "You've been invited! Get 500 free credits.",
      hero: {
        tagline: 'AI-Powered Market Intelligence',
        title: 'Signal, not noise.',
        subtitle: 'The private intelligence terminal for serious traders. Real-time data, technical analysis, and AI insights for Crypto, Gold, and Silver.',
        cta: 'Start for Free',
        ctaInvited: 'Claim 500 Free Credits & Start',
        secondary: 'Explore features',
        live: 'LIVE',
        delayed: 'DELAYED',
        loading: 'loading data…',
        unavailable: 'data unavailable',
        source: 'Source: Binance · PAXG/USDT',
        updatedAt: 'updated {{time}}'
      },
      stats: {
        assets: '16 assets',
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
        title: 'Invite friends, earn credits.',
        desc: 'Share your private invite link. When a friend joins, you earn 500 credits — automatically, tracked in your dashboard.',
        perk1: 'Unique referral link on every account',
        perk2: '500 credits per verified signup',
        perk3: 'Live invite and credit tracking',
        cta: 'Learn More'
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
      unit: { credit: 'credits' },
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