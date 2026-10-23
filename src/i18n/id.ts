/**
 * Terjemahan Indonesia — disimpan untuk rujukan masa depan.
 *
 * TIDAK diimport oleh aplikasi semasa fasa English-only. Fail ini sengaja
 * dibiarkan di luar graph bundle supaya tidak menambah saiz JavaScript.
 */

import { landingId } from './landing';

export const id = {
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
      tier4Requirement: 'Perlu 10 Top-Up · Lencana Founding',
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
      rewardTopupAmount: '+90',
      rewardTopupText: 'Kredit apabila rakan anda membuat Top-Up pertama.',
      rewardCommissionAmount: '10%',
      rewardCommissionText: 'Komisen tunai pada setiap Top-Up.',
      rewardInfo: 'Kredit AI dan komisen tunai dikreditkan secara automatik hanya selepas downline membuat Top-Up. Pendaftaran sahaja tidak layak.',
      loading: 'Memuat...',
      error: 'Gagal memuat statistik. Coba lagi.',
      close: 'Tutup'
    },

    // Landing page (publik)
    landing: landingId,

    // Treasury (4 dompet)
    treasury: {
      title: 'Treasury',
      overview: { title: 'Ringkasan Treasury' },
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
        alpha_vault: { name: 'Alpha Vault', desc: 'Dialokasikan untuk auto-trade', note: 'Dikunci untuk Auto-Trade. Kredit tidak boleh ditukar kembali kepada USD.' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Komisi tunai (USD)', note: 'Komisi afiliasi. P&L Auto-Trade dijejaki secara berasingan.' },
        auto_trade_tracker: { name: 'Auto-Trade Tracker', desc: 'P&L Auto-Trade tidak boleh dikeluarkan (USD)', note: 'Hanya tracker — P&L Auto-Trade tidak boleh dikeluarkan dari vault ini.' }
      },
      transfer: {
        title: 'Pindahkan dana & kredit',
        desc: 'VANT Reserve (USD) → Core Node / Alpha Vault (kredit). Kredit Alpha Vault dikunci untuk Auto-Trade dan tidak boleh dipindahkan keluar. Core Node tidak dapat dipindahkan.',
        from: 'Dari',
        to: 'Ke',
        quickCore: 'Ke Core',
        quickAlpha: 'Ke Alpha',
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
        alphaLockedNote: 'Kredit dalam Alpha Vault tidak boleh ditukar kembali kepada USD atau VANT Reserve.',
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
        badge2: 'Independen',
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
        independent: {
          title: 'Platform independen',
          desc:
            'BlackVant beroperasi sebagai platform intelijen pasar independen dan tidak terafiliasi dengan lembaga keuangan, broker, atau dana investasi mana pun.'
        },
        transparency: {
          title: 'Transparan sejak awal',
          desc:
            'Model, biaya, dan kontrol risiko kami terdokumentasi serta dapat diaudit, sehingga setiap sinyal dan keputusan dapat ditelusuri.'
        },
        note:
          'Ketersediaan produk dapat berbeda di setiap yurisdiksi.'
      },
      disclaimer: {
        title: 'Penafian penting',
        body:
          'BlackVant adalah platform intelijen pasar independen. Tidak terafiliasi dengan lembaga keuangan mana pun. BUKAN nasihat keuangan. BlackVant menyediakan perangkat lunak kecerdasan pasar dan infrastruktur teknologi. Tidak ada bagian dari halaman ini yang merupakan nasihat keuangan, investasi, hukum, atau pajak, maupun penawaran untuk membeli atau menjual aset apa pun. Trading mengandung risiko besar, termasuk kehilangan modal. Kinerja masa lalu dan hasil simulasi bukan jaminan hasil di masa depan.'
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
      mute: 'Senyapkan pop-up alert',
      unmute: 'Hidupkan pop-up alert',
      muted: 'Senyap',
      batchToast: '🔔 {{count}} Alert Radar baharu dikesan. Klik untuk lihat.',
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
      terminalTitle: 'Terminal AI',
      close: 'Tutup chat',
      empty: 'Tanya apa saja tentang pasar, indikator, alert Radar, atau berita terbaru.',
      placeholder: 'Ketik pesan…',
      send: 'Kirim',
      stop: 'Hentikan',
      clear: 'Kosongkan percakapan',
      expand: 'Besarkan chat',
      minimize: 'Kecilkan chat',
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
      EURUSD: 'Euro (EUR/USD)',
      GBPUSD: 'Pound Inggris (GBP/USD)',
      USDJPY: 'Dolar AS/Yen Jepang (USD/JPY)',
      AUDUSD: 'Dolar Australia (AUD/USD)',
      USDCAD: 'Dolar AS/Dolar Kanada (USD/CAD)',
      USDCHF: 'Dolar AS/Franc Swiss (USD/CHF)',
      NZDUSD: 'Dolar Selandia Baru (NZD/USD)',
      GBPJPY: 'Pound Inggris/Yen Jepang (GBP/JPY)',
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
      PEPEUSD: 'Pepe (PEPE/USD)',
      TONUSD: 'Toncoin (TON/USD)'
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
