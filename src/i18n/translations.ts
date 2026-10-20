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

    // Ralat UI tidak dijangka (Error Boundary)
    errorBoundary: {
      title: 'Terjadi kesalahan',
      message: 'Aplikasi menghadapi masalah yang tidak dijangka. Muat semula halaman untuk mencuba lagi.',
      reload: 'Muat semula',
      home: 'Kembali ke beranda'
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
      subtitle: 'Bina empayar 4 tingkat Anda — kredit AI + komisen tunai pada setiap Top-Up downline.',
      yourLink: 'Tautan undangan Anda',
      copy: 'Salin Tautan',
      copied: 'Tersalin!',
      code: 'Kode',
      invites: 'Teman diundang',
      signups: 'Direct',
      topups: 'Direct Aktif',
      topupProgress: 'Kemajuan Top-Up',
      empireTitle: 'Peta Empayar Anda',
      empireSubtitle: 'Empat tingkat. Kredit AI + peratus tunai pada setiap Top-Up.',
      tiers: 'Tingkat',
      tierLabel: 'Tingkat {{tier}}',
      tier1Name: 'Direct Friends',
      tier1Rate: '90',
      tier1CashRate: '10%',
      tier1Desc: '90 kredit + 10% tunai setiap kali rakan langsung Anda Top-Up.',
      tier1Requirement: 'Tingkat asas — tiada syarat minimum',
      tier2Name: 'Squad',
      tier2Rate: '10',
      tier2CashRate: '3%',
      tier2Desc: '10 kredit + 3% tunai setiap kali anggota Squad Top-Up.',
      tier2Requirement: 'Perlu 3 Direct Aktif',
      tier3Name: 'Legion',
      tier3Rate: '5',
      tier3CashRate: '2%',
      tier3Desc: '5 kredit + 2% tunai setiap kali anggota Legion Top-Up.',
      tier3Requirement: 'Perlu 10 Direct & 5 Squad',
      tier4Name: 'Empire',
      tier4Rate: '2',
      tier4CashRate: '1%',
      tier4Desc: '2 kredit + 1% tunai setiap kali anggota Empire Top-Up.',
      tier4Requirement: 'Perlu Lencana Founding',
      unlocked: 'Terbuka',
      locked: 'Terkunci',
      unlockedHint: 'Kredit + tunai setiap Top-Up',
      lockedHint: 'Selesaikan syarat',
      requirementActiveDirects: '{{current}}/{{target}} Direct Aktif',
      requirementDirects: '{{current}}/{{target}} Direct',
      requirementSquad: '{{current}}/{{target}} Squad',
      requirementFounding: '{{current}}/{{target}} Top-Up',
      foundingFull: 'Semua 100 slot Founding Affiliate telah diambil.',
      topupOnlyNote: 'Kredit dan komisen tunai hanya dibayar apabila ahli rangkaian Anda membuat Top-Up — pendaftaran sahaja tidak layak.',
      foundingUnlock: 'Jemput 10 rakan yang membuat Top-Up untuk membuka Lencana Founding Affiliate (Hanya 100 tempat di seluruh dunia).',
      foundingAffiliate: 'Founding Affiliate',
      credits: 'Kredit AI',
      cash: 'Tunai',
      cashCommission: 'Komisen Tunai',
      rewardsTitle: 'Ganjaran Anda',
      rewardSignupAmount: '+10',
      rewardSignupText: 'Kredit apabila rakan anda mendaftar.',
      rewardTopupAmount: '+90',
      rewardTopupText: 'Kredit apabila rakan anda membuat Top-Up pertama.',
      rewardCommissionAmount: '$5',
      rewardCommissionText: 'Komisen Tunai apabila rakan anda Top-Up $50 atau lebih.',
      rewardInfo: 'Kredit AI dan komisen tunai dikreditkan secara automatik hanya selepas downline membuat Top-Up. Pendaftaran sahaja tidak layak.',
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
        desc: 'Bagikan pautan unik Anda. Empat tingkat terbuka apabila rangkaian Anda berkembang — setiap bonus dibayar hanya apabila downline Top-Up.',
        rewardSignupAmount: '+10',
        rewardSignupText: 'Kredit apabila rakan Anda mendaftar.',
        rewardTopupAmount: '+90',
        rewardTopupText: 'Kredit apabila rakan Anda membuat Top-Up pertama.',
        rewardCommissionAmount: '$5',
        rewardCommissionText: 'Komisen Tunai apabila rakan Anda Top-Up $50 atau lebih.',
        perk1: 'Tautan referral unik di setiap akun',
        perk2: 'Bonus terbuka pada Top-Up sebenar, bukan pendaftaran',
        perk3: 'Lencana Founding Affiliate membuka Tier Empire',
        cta: 'Mulai Jemput Rakan',
        note: 'Kredit AI dan komisen tunai dibayar hanya apabila downline membuat Top-Up. Pendaftaran sahaja tidak layak.'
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
      totalCredits: 'Kredit AI & Trade',
      unit: { credit: 'kredit', usd: 'USD' },
      topup: {
        title: 'Tambah Dana VANT Reserve',
        subtitle: 'Tambah baki USD VANT Reserve anda',
        cta: 'Tambah Dana',
        select: 'Pilih',
        working: 'Membuat invoice…',
        providerLabel: 'Kaedah pembayaran',
        customAmount: 'Jumlah tersuai (USD)',
        quickSelect: 'Pilih pantas',
        minAmountError: 'Top-up minimum ialah $2.00.',
        invalidAmountError: 'Masukkan jumlah USD yang sah dengan maksimum 2 tempat perpuluhan.',
        payWithCrypto: 'Bayar dengan Kripto',
        providers: {
          crypto: 'Kripto (NOWPayments)',
          dodo: 'Kad / Apple Pay (Dodo)'
        },
        note: 'Anda akan diarahkan ke NOWPayments. Baki USD VANT Reserve dikreditkan selepas pembayaran disahkan.',
        dodoNote: 'Anda akan diarahkan ke Dodo Payments. VANT Reserve dikreditkan selepas pembayaran disahkan.',
        error: 'Gagal membuat invoice. Silakan coba lagi.',
        dodoError: 'Gagal membuat checkout kad. Silakan coba lagi.',
        dodoNotConfigured: 'Pembayaran kad belum tersedia. Silakan gunakan Crypto (NOWPayments).',
        minDeposit: 'Deposit minimum ialah $2',
        taxNote: 'Nota: Cukai tambahan dan fi gateway akan dikira semasa checkout.',
        baseAmount: 'Jumlah asas VANT Reserve',
        receiveCredits: 'Kredit selepas pindah ($1 = 50)',
        baseCreditNote: 'VANT Reserve dikreditkan dengan jumlah asas ({{amount}}), bukan jumlah termasuk cukai dan fi gateway.',
        payWithCard: 'Bayar dengan Kad',
        paying: 'Membuka checkout...',
        success: 'Pembayaran diterima — baki VANT Reserve akan dikemas kini selepas disahkan.',
        cancel: 'Pembayaran dibatalkan.',
        close: 'Tutup'
      },
      wallets: {
        vant_reserve: {
          name: 'VANT Reserve',
          desc: 'Baki USD untuk AI atau Auto-Trade (tidak dapat dikeluarkan sebagai tunai)',
          depositNote: 'Deposit dana untuk kegunaan AI atau Auto-Trade.',
        },
        core_node: { name: 'Core Node', desc: 'Kredit utama & bonus sambutan', note: 'Kredit Core Node hanya untuk penggunaan AI.' },
        alpha_vault: { name: 'Alpha Vault', desc: 'Dialokasikan untuk auto-trade' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Komisi tunai (USD)' }
      },
      transfer: {
        title: 'Pindahkan dana & kredit',
        desc: 'VANT Reserve (USD) → Core Node / Alpha Vault (kredit) · Alpha Vault → VANT Reserve. Core Node tidak dapat dipindahkan.',
        from: 'Dari',
        to: 'Ke',
        quickCore: 'Ke Core',
        quickAlpha: 'Ke Alpha',
        withdraw: 'Tarik ke VANT Reserve',
        noTarget: 'Tidak ada pilihan',
        toAlpha: 'Core → Alpha',
        toCore: 'Alpha → Core',
        amount: 'Jumlah',
        amountUsd: 'Jumlah (USD)',
        amountCredits: 'Jumlah (Kredit)',
        max: 'Maks',
        available: 'Tersedia: {{value}} kredit',
        availableUsd: 'Tersedia: {{value}} USD',
        minCoreNote: 'Minimum: $5.00 (Anda akan menerima 250 Kredit AI)',
        minAlphaNote: 'Minimum: $10.00 (Anda akan menerima 500 Kredit Trade)',
        minCoreShort: 'Min: 250 Kredit ($5)',
        minAlphaShort: 'Min: 500 Kredit ($10)',
        minimumCore: 'Pindahan minimum ke Core Node ialah $5.00 (250 kredit).',
        minimumAlpha: 'Pindahan minimum ke Alpha Vault ialah $10.00 (500 kredit).',
        receiveCore: 'Anda akan menerima {{credits}} Kredit AI',
        receiveAlpha: 'Anda akan menerima {{credits}} Kredit Trade',
        receiveUsd: 'Anda akan menerima {{amount}} dalam VANT Reserve',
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
          affiliate_cash_tier1: 'Komisen tunai Tier 1 (10%)',
          affiliate_cash_tier2: 'Komisen tunai Tier 2 (3%)',
          affiliate_cash_tier3: 'Komisen tunai Tier 3 (2%)',
          affiliate_cash_tier4: 'Komisen tunai Tier 4 (1%)',
          affiliate_tier1: 'Afiliasi Tier 1 (Direct)',
          affiliate_tier2: 'Afiliasi Tier 2 (Squad)',
          affiliate_tier3: 'Afiliasi Tier 3 (Legion)',
          affiliate_tier4: 'Afiliasi Tier 4 (Empire)',
          ai_chat: 'Penggunaan AI',
          transfer_in: 'Transfer masuk',
          transfer_out: 'Transfer keluar',
          topup: 'Top-up',
          commission: 'Komisi',
          auto_trade_profit: 'Keuntungan auto-trade (70%)',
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

    // Real Trading (Hybrid Model)
    realTrading: {
      tabs: {
        simulation: 'Simulasi',
        real: 'Real Trading (API)'
      },
      premium: {
        badge: 'Fitur Premium',
        title: 'Real Auto-Trade',
        description: 'Hubungkan akun Binance Anda sendiri dan biarkan Alpha Vault trading dengan modal nyata.',
        price: '$19',
        perMonth: '/bulan',
        benefit1: 'Akun Binance milik Anda, dana tetap di exchange',
        benefit2: 'Real P&L langsung dari pasar',
        benefit3: 'Stop & Withdraw Profits kapan saja',
        subscribe: 'Subscribe Now',
        working: 'Membuka checkout...',
        note: 'Checkout aman. Batalkan kapan saja.',
        alreadyPaid: 'Sudah bayar?',
        refresh: 'Perbarui status',
        status: 'Status langganan',
        active: 'Premium aktif',
        inactive: 'Belum langgan',
        activeUntil: 'Aktif hingga {{date}}',
        checkout_unavailable: 'Checkout belum tersedia. Coba lagi nanti.'
      },
      connect: {
        title: 'Hubungkan exchange',
        subtitle: 'Gunakan API key Binance dengan izin Spot Trading. Withdrawal harus tetap nonaktif.',
        apiKey: 'Binance API Key',
        apiKeyPlaceholder: 'Tempel API key Anda',
        secretKey: 'Binance Secret Key',
        secretPlaceholder: 'Tempel secret key Anda',
        show: 'Tampilkan',
        hide: 'Sembunyikan',
        warningTitle: 'PENTING',
        warning: 'DO NOT enable Withdrawal permissions.',
        warningDetail: 'BlackVant hanya membutuhkan Spot Trading. Key dengan akses penarikan akan ditolak.',
        submit: 'Connect Exchange',
        connecting: 'Menghubungkan...',
        security: 'Key hanya dipakai untuk menghubungkan akun dan tidak ditampilkan lagi.',
        sessionOnly: 'Mode preview: backend trading aman belum dikonfigurasi, jadi koneksi hanya bertahan di tab ini.',
        connected: 'Terhubung ke Binance (Hanya Baca/Dagang)',
        connectedAt: 'Terhubung {{date}}',
        disconnect: 'Putuskan',
        balance: 'Saldo Alpha Vault',
        fee: 'Biaya per trade',
        feeValue: '5 Kredit',
        feeNote: '5 kredit dikenakan untuk setiap trade nyata.',
        noBalance: 'Pindahkan kredit ke Alpha Vault dari Treasury terlebih dahulu.'
      },
      dashboard: {
        title: 'Meja real trading',
        running: 'Real bot berjalan',
        idle: 'Siap dimulai',
        sessionNote: 'Mod preview — tiada order sebenar dihantar ke Binance sehingga backend trading selamat disambungkan.',
        realPnl: 'Real P&L',
        livePrice: 'Harga langsung',
        allocated: 'Modal',
        entry: 'Harga masuk',
        started: 'Mulai',
        pnlPct: 'Real P&L ({{value}}%)',
        estimatedFee: 'Biaya trade: {{value}} kredit',
        stop: 'Stop & Withdraw Profits',
        stopping: 'Menarik dana...',
        settled: 'Posisi ditutup',
        settledPnl: 'Real P&L',
        settledFee: 'Biaya trade',
        settledPerformance: 'Fi prestasi (30%)',
        settledClosed: 'Ditutup',
        settledReturned: 'Ditarik',
        settledNote: 'Permintaan penarikan dikirim ke exchange Anda.',
        settledPreview: 'Hanya preview — tidak ada dana yang dipindahkan.',
        settledLiveNote: 'Posisi ditutup di Binance. Hasil kembali ke spot wallet Anda.',
        close: 'Tutup',
        startTitle: 'Mulai real auto-trade',
        start: 'Start Real Bot',
        strategy: 'Strategi',
        asset: 'Pasar',
        amount: 'Alokasikan kredit',
        max: 'Maks',
        quantity: 'Kuantiti',
        available: 'Tersedia: {{value}} kredit',
        waitingTitle: 'Menunggu signal seterusnya',
        waitingBody: 'Bot memantau pasaran. Posisi sebenar akan muncul di sini apabila signal Radar dilaksanakan.',
        profitShare: 'Perkongsian Untung: Anda simpan 70% keuntungan. BlackVant mengambil 30% sebagai fi prestasi.',
        performanceFeeTitle: 'Fi prestasi — 30%',
        performanceFeeNote: 'Fi prestasi 30% direkodkan ke akaun platform; 70% keuntungan dikreditkan ke Settlement Vault anda. USD sebenar kekal di Binance.',
        note: 'Order nyata dieksekusi melalui layanan trading aman. Dana simulasi tetap terpisah.',
        cryptoOnly: 'Dagangan sebenar hanya tersedia untuk mata wang kripto.',
        cryptoOnlyDetail: 'Binance Spot menyokong 21 pasangan kripto, termasuk BTC, ETH, SOL, BNB, XRP, ADA, DOGE, LINK, AVAX, DOT, TRX, LTC, BCH, NEAR, APT, SUI, ARB, OP, ATOM, INJ dan PEPE.',
      },
      errors: {
        insufficient_funds: 'Kredit tidak cukup di Alpha Vault.',
        invalid_amount: 'Jumlah tidak valid.',
        invalid_price: 'Gagal mendapatkan harga pasar yang valid.',
        invalid_credentials: 'API key atau secret tidak valid.',
        withdraw_forbidden: 'Kebenaran Withdraw aktif. Buat API key baharu dengan Withdraw dimatikan.',
        trade_required: 'Aktifkan kebenaran Spot Trading pada API key ini.',
        read_required: 'Aktifkan kebenaran Read pada API key ini.',
        transfer_forbidden: 'Matikan kebenaran Internal/Universal Transfer.',
        not_connected: 'Hubungkan exchange terlebih dahulu.',
        backend_unavailable: 'Backend trading belum dikonfigurasi.',
        network: 'Tidak ada koneksi. Coba lagi.',
        checkout_unavailable: 'Checkout belum tersedia. Coba lagi nanti.',
        unknown: 'Terjadi kesalahan tak terduga. Coba lagi.'
      }
    },

    // About BlackVant
    about: {
      meta: {
        title: 'Tentang BlackVant — Isyarat, Bukan Bunyi Bising',
        description:
          'BlackVant adalah fintech AI bertaraf institusi yang membina kecerdasan pasar waktu nyata, analitik prediktif, dan infrastruktur auto-trade hibrida.'
      },
      eyebrow: 'Tentang BlackVant',
      title: 'Kecerdasan untuk pasar yang tidak pernah tidur.',
      tagline: 'Isyarat, bukan bunyi bising. Masa depan AI FinTech.',
      description:
        'BlackVant menggabungkan mesin pasar neural, infrastruktur data langsung, dan eksekusi yang disiplin dalam satu terminal bertaraf institusi.',
      cta: {
        platform: 'Jelajahi platform',
        mission: 'Misi kami'
      },
      hero: {
        badge1: 'Berbasis AI',
        badge2: 'Gibraltar',
        badge3: 'Dibangun untuk pasar 24/7'
      },
      mission: {
        eyebrow: 'Misi kami',
        title: 'Ubah kebisingan pasar menjadi keputusan.',
        body1:
          'Pasar menghasilkan lebih banyak data dalam satu menit daripada yang bisa diproses sebagian besar tim dalam sehari. BlackVant hadir untuk menutup jarak itu.',
        body2:
          'Kami membangun alat yang membantu trader dan operator melihat dengan jernih, bertindak dengan sengaja, dan mengelola risiko secara disiplin.',
        point1: 'Kecerdasan bertaraf institusi, dapat diakses.',
        point2: 'Model transparan. Keputusan yang dapat diaudit.',
        point3: 'Keamanan dan kepatuhan sejak awal.',
        visualLabel: 'Neural Market Engine',
        visualCaption: 'Inferensi langsung · Multi-aset · 24/7'
      },
      technology: {
        eyebrow: 'Teknologi',
        title: 'Satu stack. Tiga lapisan keunggulan.',
        description:
          'Dari data pasar mentah hingga eksekusi, setiap lapisan dirancang untuk mengurangi latensi dan kebisingan.',
        items: {
          neural: {
            title: 'Neural Market Engine',
            desc:
              'Model multi-lapisan yang membaca price action, likuiditas, volatilitas, dan sentimen untuk memunculkan sinyal dengan keyakinan tinggi.'
          },
          data: {
            title: 'Real-time Data',
            desc:
              'Feed langsung dari kripto, logam, energi, dan pasar global — dinormalisasi menjadi satu aliran data yang bersih dan berlatensi rendah.'
          },
          vault: {
            title: 'Alpha Vault',
            desc:
              'Lapisan eksekusi hibrida untuk simulasi dan trading nyata, dengan kontrol risiko, pelacakan P&L, dan biaya yang transparan.'
          }
        }
      },
      trust: {
        eyebrow: 'Kepercayaan & Keamanan',
        title: 'Dibangun untuk kepercayaan institusional.',
        description:
          'Keamanan, kustodi, dan tata kelola diperlakukan sebagai fitur produk — bukan hal yang dipikirkan belakangan.',
        blacktower: {
          title: 'Blacktower (Gibraltar)',
          desc:
            'Struktur korporat BlackVant dibangun melalui Blacktower di Gibraltar, yurisdiksi Eropa Tier-1 yang dikenal untuk layanan keuangan.'
        },
        gfsc: {
          title: 'Selaras GFSC',
          desc:
            'Kerangka kepatuhan kami dirancang mengikuti standar Gibraltar Financial Services Commission, dengan auditabilitas dan kontrol risiko yang terintegrasi.'
        },
        note:
          'Status regulasi dan ketersediaan produk dapat berbeda di setiap yurisdiksi.'
      },
      disclaimer: {
        title: 'Penafian penting',
        body:
          'BlackVant menyediakan perangkat lunak kecerdasan pasar dan infrastruktur teknologi. Tidak ada bagian dari halaman ini yang merupakan nasihat keuangan, investasi, hukum, atau pajak, maupun penawaran untuk membeli atau menjual aset apa pun. Trading mengandung risiko besar, termasuk kehilangan modal. Kinerja masa lalu dan hasil simulasi bukan jaminan hasil di masa depan.'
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
      LINKUSD: 'Chainlink (LINK/USD)',
      AVAXUSD: 'Avalanche (AVAX/USD)',
      DOTUSD: 'Polkadot (DOT/USD)',
      TRXUSD: 'TRON (TRX/USD)',
      LTCUSD: 'Litecoin (LTC/USD)',
      BCHUSD: 'Bitcoin Cash (BCH/USD)',
      NEARUSD: 'NEAR Protocol (NEAR/USD)',
      APTUSD: 'Aptos (APT/USD)',
      SUIUSD: 'Sui (SUI/USD)',
      ARBUSD: 'Arbitrum (ARB/USD)',
      OPUSD: 'Optimism (OP/USD)',
      ATOMUSD: 'Cosmos (ATOM/USD)',
      INJUSD: 'Injective (INJ/USD)',
      PEPEUSD: 'Pepe (PEPE/USD)'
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

    // Unexpected UI error (Error Boundary)
    errorBoundary: {
      title: 'Something went wrong',
      message: 'The app hit an unexpected error. Reload the page to try again.',
      reload: 'Reload page',
      home: 'Back to home'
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
      subtitle: 'Build your 4-tier empire — AI credits + cash commission on every downline top-up.',
      yourLink: 'Your invite link',
      copy: 'Copy Link',
      copied: 'Copied!',
      code: 'Code',
      invites: 'Friends invited',
      signups: 'Directs',
      topups: 'Active Directs',
      topupProgress: 'Top-Up Progress',
      empireTitle: 'Your Empire Map',
      empireSubtitle: 'Four tiers. AI credits + cash percentage on every top-up.',
      tiers: 'Tiers',
      tierLabel: 'Tier {{tier}}',
      tier1Name: 'Direct Friends',
      tier1Rate: '90',
      tier1CashRate: '10%',
      tier1Desc: '90 credits + 10% cash every time a direct friend tops up.',
      tier1Requirement: 'Base tier — no minimum requirement',
      tier2Name: 'Squad',
      tier2Rate: '10',
      tier2CashRate: '3%',
      tier2Desc: '10 credits + 3% cash every time a Squad member tops up.',
      tier2Requirement: 'Requires 3 Active Directs',
      tier3Name: 'Legion',
      tier3Rate: '5',
      tier3CashRate: '2%',
      tier3Desc: '5 credits + 2% cash every time a Legion member tops up.',
      tier3Requirement: 'Requires 10 Directs & 5 Squad',
      tier4Name: 'Empire',
      tier4Rate: '2',
      tier4CashRate: '1%',
      tier4Desc: '2 credits + 1% cash every time an Empire member tops up.',
      tier4Requirement: 'Requires Founding Badge',
      unlocked: 'Unlocked',
      locked: 'Locked',
      unlockedHint: 'Credits + cash on every top-up',
      lockedHint: 'Complete to unlock',
      requirementActiveDirects: '{{current}}/{{target}} Active Directs',
      requirementDirects: '{{current}}/{{target}} Directs',
      requirementSquad: '{{current}}/{{target}} Squad',
      requirementFounding: '{{current}}/{{target}} Top-Ups',
      foundingFull: 'All 100 Founding Affiliate slots are taken.',
      topupOnlyNote: 'Credits and cash commissions are paid only when your downline makes a Top-Up — sign-ups alone do not qualify.',
      foundingUnlock: 'Refer 10 friends who top-up to unlock the Founding Affiliate Badge (Only 100 spots globally).',
      foundingAffiliate: 'Founding Affiliate',
      credits: 'AI Credits',
      cash: 'Cash',
      cashCommission: 'Cash Commission',
      rewardsTitle: 'Your rewards',
      rewardSignupAmount: '+10',
      rewardSignupText: 'credits when your friend signs up.',
      rewardTopupAmount: '+90',
      rewardTopupText: 'credits when your friend makes their first top-up.',
      rewardCommissionAmount: '$5',
      rewardCommissionText: 'cash commission when your friend tops up $50 or more.',
      rewardInfo: 'AI credits and cash commissions are credited automatically only after your downline makes a Top-Up. Sign-ups alone do not qualify.',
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
        title: 'Share the signal. Build an empire.',
        desc: 'Share your unique invite link. Unlock four tiers as your network grows — every bonus is paid only when your downline tops up.',
        rewardSignupAmount: '+10',
        rewardSignupText: 'credits when your friend signs up.',
        rewardTopupAmount: '+90',
        rewardTopupText: 'credits when your friend makes their first top-up.',
        rewardCommissionAmount: '$5',
        rewardCommissionText: 'cash commission when your friend tops up $50 or more.',
        perk1: 'Unique referral link on every account',
        perk2: 'Bonuses unlock on real top-ups, not sign-ups',
        perk3: 'Founding Affiliate badge unlocks the Empire tier',
        cta: 'Start Inviting',
        note: 'AI credits and cash commissions are paid only when your downline makes a Top-Up. Sign-ups alone do not qualify.'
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
      totalCredits: 'AI & Trade Credits',
      unit: { credit: 'credits', usd: 'USD' },
      topup: {
        title: 'Top Up VANT Reserve',
        subtitle: 'Add to your VANT Reserve USD balance',
        cta: 'Add Funds',
        select: 'Select',
        working: 'Creating invoice…',
        providerLabel: 'Payment method',
        customAmount: 'Custom amount (USD)',
        quickSelect: 'Quick select',
        minAmountError: 'Minimum top-up is $2.00.',
        invalidAmountError: 'Enter a valid USD amount with up to 2 decimal places.',
        payWithCrypto: 'Pay with Crypto',
        providers: {
          crypto: 'Crypto (NOWPayments)',
          dodo: 'Card / Apple Pay (Dodo)'
        },
        note: 'You will be redirected to NOWPayments. Your VANT Reserve USD balance is credited after the payment is confirmed.',
        dodoNote: 'You will be redirected to Dodo Payments. VANT Reserve is credited after the payment is confirmed.',
        error: 'Could not create the invoice. Please try again.',
        dodoError: 'Could not create the card checkout. Please try again.',
        dodoNotConfigured: 'Card payments are not available yet. Please use Crypto (NOWPayments).',
        minDeposit: 'Minimum deposit is $2',
        taxNote: 'Note: Additional taxes and gateway fees will be calculated at checkout.',
        baseAmount: 'VANT Reserve base amount',
        receiveCredits: 'Credits after transfer ($1 = 50)',
        baseCreditNote: 'VANT Reserve is credited with the base amount ({{amount}}), not the total including taxes and gateway fees.',
        payWithCard: 'Pay with Card',
        paying: 'Opening checkout...',
        success: 'Payment received — your VANT Reserve balance will update after confirmation.',
        cancel: 'Payment cancelled.',
        close: 'Close'
      },
      wallets: {
        vant_reserve: {
          name: 'VANT Reserve',
          desc: 'USD balance for AI or Auto-Trade (not withdrawable as cash)',
          depositNote: 'Deposit funds to use for AI or Auto-Trade.'
        },
        core_node: { name: 'Core Node', desc: 'Main credits & welcome bonus', note: 'Core Node credits are for AI usage only.' },
        alpha_vault: { name: 'Alpha Vault', desc: 'Allocated for auto-trade' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Cash commissions (USD)' }
      },
      transfer: {
        title: 'Transfer funds & credits',
        desc: 'VANT Reserve (USD) → Core Node / Alpha Vault (credits) · Alpha Vault → VANT Reserve. Core Node cannot be transferred.',
        from: 'From',
        to: 'To',
        quickCore: 'To Core',
        quickAlpha: 'To Alpha',
        withdraw: 'Withdraw to VANT Reserve',
        noTarget: 'No options',
        toAlpha: 'Core → Alpha',
        toCore: 'Alpha → Core',
        amount: 'Amount',
        amountUsd: 'Amount (USD)',
        amountCredits: 'Amount (Credits)',
        max: 'Max',
        available: 'Available: {{value}} credits',
        availableUsd: 'Available: {{value}} USD',
        minCoreNote: 'Minimum: $5.00 (You will receive 250 AI Credits)',
        minAlphaNote: 'Minimum: $10.00 (You will receive 500 Trade Credits)',
        minCoreShort: 'Min: 250 Credits ($5)',
        minAlphaShort: 'Min: 500 Credits ($10)',
        minimumCore: 'Minimum transfer to Core Node is $5.00 (250 credits).',
        minimumAlpha: 'Minimum transfer to Alpha Vault is $10.00 (500 credits).',
        receiveCore: 'You will receive {{credits}} AI Credits',
        receiveAlpha: 'You will receive {{credits}} Trade Credits',
        receiveUsd: 'You will receive {{amount}} in VANT Reserve',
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
          affiliate_cash_tier1: 'Affiliate cash Tier 1 (10%)',
          affiliate_cash_tier2: 'Affiliate cash Tier 2 (3%)',
          affiliate_cash_tier3: 'Affiliate cash Tier 3 (2%)',
          affiliate_cash_tier4: 'Affiliate cash Tier 4 (1%)',
          affiliate_tier1: 'Affiliate Tier 1 (Direct)',
          affiliate_tier2: 'Affiliate Tier 2 (Squad)',
          affiliate_tier3: 'Affiliate Tier 3 (Legion)',
          affiliate_tier4: 'Affiliate Tier 4 (Empire)',
          ai_chat: 'AI usage',
          transfer_in: 'Transfer in',
          transfer_out: 'Transfer out',
          topup: 'Top-up',
          commission: 'Commission',
          auto_trade_profit: 'Auto-trade profit (70%)',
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

    // Real Trading (Hybrid Model)
    realTrading: {
      tabs: {
        simulation: 'Simulation',
        real: 'Real Trading (API)'
      },
      premium: {
        badge: 'Premium Feature',
        title: 'Real Auto-Trade',
        description: 'Connect your own Binance account and let Alpha Vault trade with real capital.',
        price: '$19',
        perMonth: '/month',
        benefit1: 'Your own Binance account, your funds stay on the exchange',
        benefit2: 'Real P&L straight from the live market',
        benefit3: 'Stop & Withdraw Profits at any time',
        subscribe: 'Subscribe Now',
        working: 'Opening checkout...',
        note: 'Secure checkout. Cancel anytime.',
        alreadyPaid: 'Already paid?',
        refresh: 'Refresh status',
        status: 'Subscription status',
        active: 'Premium active',
        inactive: 'Not subscribed',
        activeUntil: 'Active until {{date}}',
        checkout_unavailable: 'Checkout is not available yet. Please try again later.'
      },
      connect: {
        title: 'Connect your exchange',
        subtitle: 'Use a Binance API key with Spot Trading enabled. Withdrawals must stay disabled.',
        apiKey: 'Binance API Key',
        apiKeyPlaceholder: 'Paste your API key',
        secretKey: 'Binance Secret Key',
        secretPlaceholder: 'Paste your secret key',
        show: 'Show',
        hide: 'Hide',
        warningTitle: 'IMPORTANT',
        warning: 'DO NOT enable Withdrawal permissions.',
        warningDetail: 'BlackVant only needs Spot Trading. Keys with withdrawal access will be rejected.',
        submit: 'Connect Exchange',
        connecting: 'Connecting...',
        security: 'Keys are used only to connect your account and are never shown again.',
        sessionOnly: 'Preview mode: the secure trading backend is not configured, so the connection stays in this tab only.',
        connected: 'Connected to Binance (Read/Trade Only)',
        connectedAt: 'Connected {{date}}',
        disconnect: 'Disconnect',
        balance: 'Alpha Vault balance',
        fee: 'Cost per trade',
        feeValue: '5 credits',
        feeNote: '5 credits are charged for every real trade.',
        noBalance: 'Move credits into Alpha Vault from Treasury first.'
      },
      dashboard: {
        title: 'Real trading desk',
        running: 'Real bot running',
        idle: 'Ready to start',
        sessionNote: 'Preview mode — no real orders are sent to Binance until the secure trading backend is connected.',
        realPnl: 'Real P&L',
        livePrice: 'Live price',
        allocated: 'Allocated',
        entry: 'Entry price',
        started: 'Started',
        pnlPct: 'Real P&L ({{value}}%)',
        estimatedFee: 'Trade fee: {{value}} credits',
        stop: 'Stop & Withdraw Profits',
        stopping: 'Withdrawing...',
        settled: 'Position closed',
        settledPnl: 'Real P&L',
        settledFee: 'Trade fee',
        settledPerformance: 'Performance fee (30%)',
        settledClosed: 'Closed',
        settledReturned: 'Withdrawn',
        settledNote: 'Withdrawal request sent to your exchange.',
        settledPreview: 'Preview only — no funds were moved.',
        settledLiveNote: 'Position closed on Binance. Proceeds are back in your spot wallet.',
        close: 'Close',
        startTitle: 'Start real auto-trade',
        start: 'Start Real Bot',
        strategy: 'Strategy',
        asset: 'Market',
        amount: 'Allocate credits',
        max: 'Max',
        quantity: 'Quantity',
        available: 'Available: {{value}} credits',
        waitingTitle: 'Waiting for the next signal',
        waitingBody: 'The bot is scanning the market. Live positions appear here when a Radar signal is executed.',
        profitShare: 'Profit Share: You keep 70% of your profits. BlackVant takes 30% as a performance fee.',
        performanceFeeTitle: 'Performance fee — 30%',
        performanceFeeNote: 'The 30% performance fee is recorded in the platform account; 70% of profit is credited to your Settlement Vault. The actual USD stays in Binance.',
        note: 'Real orders are executed through the secure trading service. Simulation funds stay separate.',
        cryptoOnly: 'Real trading is only available for Cryptocurrencies.',
        cryptoOnlyDetail: 'Binance Spot supports 21 crypto pairs, including BTC, ETH, SOL, BNB, XRP, ADA, DOGE, LINK, AVAX, DOT, TRX, LTC, BCH, NEAR, APT, SUI, ARB, OP, ATOM, INJ and PEPE.',
      },
      errors: {
        insufficient_funds: 'Not enough credits in Alpha Vault.',
        invalid_amount: 'Invalid amount.',
        invalid_price: 'Could not fetch a valid market price.',
        invalid_credentials: 'Invalid API key or secret.',
        withdraw_forbidden: 'Withdrawal permission is enabled. Create a new key with Withdraw disabled.',
        trade_required: 'Enable Spot Trading permission on this API key.',
        read_required: 'Enable Read permission on this API key.',
        transfer_forbidden: 'Disable Internal/Universal Transfer permissions.',
        not_connected: 'Connect your exchange first.',
        backend_unavailable: 'Trading backend is not configured.',
        network: 'No connection. Try again.',
        checkout_unavailable: 'Checkout is not available yet. Please try again later.',
        unknown: 'Unexpected error. Try again.'
      }
    },

    // About BlackVant
    about: {
      meta: {
        title: 'About BlackVant — Signal, Not Noise',
        description:
          'BlackVant is an institutional-grade AI fintech building real-time market intelligence, predictive analytics, and hybrid auto-trade infrastructure.'
      },
      eyebrow: 'About BlackVant',
      title: 'Intelligence for markets that never sleep.',
      tagline: 'Signal, not noise. The future of AI FinTech.',
      description:
        'BlackVant combines a neural market engine, live data infrastructure, and disciplined execution into one institutional-grade terminal.',
      cta: {
        platform: 'Explore the platform',
        mission: 'Our mission'
      },
      hero: {
        badge1: 'AI-native',
        badge2: 'Gibraltar',
        badge3: 'Built for 24/7 markets'
      },
      mission: {
        eyebrow: 'Our mission',
        title: 'Turn market noise into decisions.',
        body1:
          'Markets generate more data in a minute than most teams can process in a day. BlackVant exists to close that gap.',
        body2:
          'We build tools that help traders and operators see clearly, act deliberately, and manage risk with discipline.',
        point1: 'Institutional-grade intelligence, accessible.',
        point2: 'Transparent models. Auditable decisions.',
        point3: 'Security and compliance by design.',
        visualLabel: 'Neural Market Engine',
        visualCaption: 'Live inference · Multi-asset · 24/7'
      },
      technology: {
        eyebrow: 'Technology',
        title: 'One stack. Three layers of edge.',
        description:
          'From raw market data to execution, every layer is designed to reduce latency and noise.',
        items: {
          neural: {
            title: 'Neural Market Engine',
            desc:
              'A multi-layer model that reads price action, liquidity, volatility, and sentiment to surface high-conviction signals.'
          },
          data: {
            title: 'Real-time Data',
            desc:
              'Live feeds across crypto, metals, energy, and global markets — normalised into one clean, low-latency stream.'
          },
          vault: {
            title: 'Alpha Vault',
            desc:
              'A hybrid execution layer for simulation and real trading, with risk controls, P&L tracking, and transparent fees.'
          }
        }
      },
      trust: {
        eyebrow: 'Trust & Security',
        title: 'Built for institutional trust.',
        description:
          'Security, custody, and governance are treated as product features — not afterthoughts.',
        blacktower: {
          title: 'Blacktower (Gibraltar)',
          desc:
            "BlackVant's corporate structure is established through Blacktower in Gibraltar, a Tier-1 European jurisdiction known for financial services."
        },
        gfsc: {
          title: 'GFSC-aligned',
          desc:
            'Our compliance framework is designed around Gibraltar Financial Services Commission standards, with auditability and risk controls built in.'
        },
        note: 'Regulatory status and product availability may vary by jurisdiction.'
      },
      disclaimer: {
        title: 'Important disclaimer',
        body:
          'BlackVant provides market intelligence software and technology infrastructure. Nothing on this page constitutes financial, investment, legal, or tax advice, or an offer to buy or sell any asset. Trading involves substantial risk, including loss of capital. Past performance and simulated results are not guarantees of future results.'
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
      LINKUSD: 'Chainlink (LINK/USD)',
      AVAXUSD: 'Avalanche (AVAX/USD)',
      DOTUSD: 'Polkadot (DOT/USD)',
      TRXUSD: 'TRON (TRX/USD)',
      LTCUSD: 'Litecoin (LTC/USD)',
      BCHUSD: 'Bitcoin Cash (BCH/USD)',
      NEARUSD: 'NEAR Protocol (NEAR/USD)',
      APTUSD: 'Aptos (APT/USD)',
      SUIUSD: 'Sui (SUI/USD)',
      ARBUSD: 'Arbitrum (ARB/USD)',
      OPUSD: 'Optimism (OP/USD)',
      ATOMUSD: 'Cosmos (ATOM/USD)',
      INJUSD: 'Injective (INJ/USD)',
      PEPEUSD: 'Pepe (PEPE/USD)'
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