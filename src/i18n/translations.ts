/**
 * File terjemahan untuk aplikasi Blackvant (Market Analysis Dashboard)
 * Format: nested object dengan dot notation untuk akses mudah
 * Default language: Indonesia (id)
 */

export const translations = {
  id: {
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
      news: 'Berita'
    },

    // Navigasi bawah (mobile)
    nav: {
      menu: 'Menu',
      chart: 'Carta',
      metrics: 'Metrik',
      chat: 'Chat',
      alerts: 'Alert'
    },

    // Laman tidak dijumpai (404)
    notFound: {
      code: '404',
      title: 'Halaman tidak dijumpai',
      message: 'Halaman yang anda cari tidak wujud atau telah dipindahkan.',
      cta: 'Kembali ke dashboard'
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
      copy: 'Salin',
      copied: 'Disalin',
      code: 'Kod',
      invites: 'Rakan dijemput',
      credits: 'Kredit',
      rewardInfo: 'Anda menerima 500 kredit untuk setiap rakan yang mendaftar melalui pautan anda.',
      loading: 'Memuatkan...',
      error: 'Gagal memuatkan statistik. Cuba lagi.',
      close: 'Tutup'
    },

    // Radar AI
    radar: {
      title: 'Radar AI',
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
      title: 'Chat AI',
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
      suggestion3: 'Apa sentimen berita terkini?'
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
      title: 'Berita Market',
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
  },
  
  en: {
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
      news: 'News'
    },

    // Bottom navigation (mobile)
    nav: {
      menu: 'Menu',
      chart: 'Chart',
      metrics: 'Metrics',
      chat: 'Chat',
      alerts: 'Alerts'
    },

    // 404 — page not found
    notFound: {
      code: '404',
      title: 'Page not found',
      message: 'The page you are looking for does not exist or has been moved.',
      cta: 'Back to dashboard'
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
      copy: 'Copy',
      copied: 'Copied',
      code: 'Code',
      invites: 'Friends invited',
      credits: 'Credits',
      rewardInfo: 'You earn 500 credits for every friend who signs up through your link.',
      loading: 'Loading...',
      error: 'Failed to load stats. Try again.',
      close: 'Close'
    },

    // Radar AI
    radar: {
      title: 'Radar AI',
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
      title: 'AI Chat',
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
      suggestion3: 'What is the recent news sentiment?'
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
      title: 'Market News',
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
  }
} as const;