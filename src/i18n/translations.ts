/**
 * Terjemahan aplikasi Blackvant (Market Analysis Dashboard) — English sahaja.
 *
 * Fasa pelancaran ini dikunci kepada EN. Fail `id.ts`, `zh.ts` dan `es.ts`
 * dikekalkan untuk rujukan tetapi TIDAK diimport, jadi tidak masuk bundle.
 */

import { landingEn } from './landing';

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
      tier4Requirement: 'Requires 10 Top-Ups · Founding Badge',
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
      rewardTopupAmount: '+90',
      rewardTopupText: 'credits when your friend makes their first top-up.',
      rewardCommissionAmount: '10%',
      rewardCommissionText: 'cash commission on every top-up.',
      rewardInfo: 'AI credits and cash commissions are credited automatically only after your downline makes a Top-Up. Sign-ups alone do not qualify.',
      loading: 'Loading...',
      error: 'Failed to load stats. Try again.',
      close: 'Close'
    },

    // Landing page (public)
    landing: landingEn,

    // Treasury (4 wallets)
    treasury: {
      title: 'Treasury',
      overview: { title: 'Treasury Overview' },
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
      withdrawal: {
        cta: 'Withdraw Cash',
        cardNote: 'Cash out affiliate commissions via USDT, USDC or bank transfer.',
        title: 'Withdraw Cash',
        subtitle: 'Request a payout from your affiliate commissions.',
        available: 'Available',
        amount: 'Amount (USD)',
        method: 'Payout method',
        address: 'Wallet address',
        usdt: 'USDT',
        usdtHint: 'TRC20, ERC20 or Solana',
        usdc: 'USDC',
        usdcHint: 'ERC20, TRC20 or Solana',
        bank: 'Bank',
        bankHint: 'Bank transfer',
        addressPlaceholder: 'Enter your {{method}} wallet address',
        bankName: 'Bank name',
        bankNamePlaceholder: 'e.g. Maybank',
        accountName: 'Account holder',
        accountNamePlaceholder: 'Full name on the account',
        accountNumber: 'Account number',
        accountNumberPlaceholder: 'Enter your account number',
        min: 'Minimum withdrawal is $10.00.',
        minNote: 'You need at least $10.00 in Settlement Vault to withdraw.',
        note: 'Requests are reviewed by the founder. Your Settlement Vault balance is updated by the server after the request is processed.',
        submit: 'Request Withdrawal',
        working: 'Submitting...',
        close: 'Close',
        successTitle: 'Withdrawal requested',
        successBody: 'Your request has been submitted for review.',
        successPending: 'The payout will be marked as paid in the founder console once it is processed.',
        errors: {
          amount_required: 'Enter an amount.',
          amount_min: 'Minimum withdrawal is $10.00.',
          amount_invalid: 'Enter a valid USD amount with up to 2 decimal places.',
          amount_too_large: 'This amount is too large for a single withdrawal.',
          insufficient_funds: 'Amount exceeds your available balance.',
          address_required: 'Enter your wallet address.',
          address_invalid: 'Enter a valid {{method}} wallet address.',
          bank_name_required: 'Enter the bank name.',
          account_name_required: 'Enter the account holder name.',
          account_number_required: 'Enter the account number.',
          account_number_invalid: 'Enter a valid account number (6–34 characters).',
          bank_invalid: 'Check your bank details and try again.',
          not_authenticated: 'Session expired. Please sign in again.',
          network: 'No connection. Try again.',
          unknown: 'Could not submit the request. Try again.'
        }
      },
      wallets: {
        vant_reserve: {
          name: 'VANT Reserve',
          desc: 'USD balance for AI or Auto-Trade (not withdrawable as cash)',
          depositNote: 'Deposit funds to use for AI or Auto-Trade.'
        },
        core_node: { name: 'Core Node', desc: 'Main credits & welcome bonus', note: 'Core Node credits are for AI usage only.' },
        alpha_vault: { name: 'Alpha Vault', desc: 'Allocated for auto-trade', note: 'Locked for Auto-Trade. Credits cannot be converted back to USD.' },
        settlement_vault: { name: 'Settlement Vault', desc: 'Affiliate cash commissions (USD)', note: 'Affiliate commissions. Auto-Trade P&L is tracked separately.' },
        auto_trade_tracker: { name: 'Auto-Trade Tracker', desc: 'Non-withdrawable Auto-Trade P&L (USD)', note: 'Tracker only — Auto-Trade P&L cannot be withdrawn from this vault.' }
      },
      transfer: {
        title: 'Transfer funds & credits',
        desc: 'VANT Reserve (USD) → Core Node / Alpha Vault (credits). Alpha Vault credits are locked for Auto-Trade and cannot be moved out. Core Node cannot be transferred.',
        from: 'From',
        to: 'To',
        quickCore: 'To Core',
        quickAlpha: 'To Alpha',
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
        alphaLockedNote: 'Credits in Alpha Vault cannot be converted back to USD or VANT Reserve.',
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
          auto_trade_profit: 'Auto-trade P&L (tracker)',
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
        profitShare: 'Profit Share: You keep 70% of new profits above your high-water mark. BlackVant takes 30% as a performance fee.',
        performanceFeeTitle: 'Performance fee — 30%',
        performanceFeeNote: 'The 30% performance fee is charged only when Auto-Trade equity reaches a new high-water mark, and is settled from your VANT Reserve. Your Settlement Vault is a non-withdrawable tracker of real P&L in Binance.',
        profitTracker: 'Auto-Trade profit tracker',
        trackerNote: 'Non-withdrawable · tracks real P&L in Binance',
        highWaterMark: 'High-water mark: {{value}}',
        netAfterFee: 'Net after unpaid fee: {{value}}',
        unpaidFeeTitle: 'Unpaid performance fee',
        unpaidFeeNote: 'New trades are paused until this fee is settled. Open positions can still be closed normally.',
        vantReserve: 'VANT Reserve: {{value}}',
        payFee: 'Pay from VANT Reserve',
        paying: 'Processing...',
        feePaid: '{{value}} settled. Trading resumed.',
        tradingPaused: 'Paused — unpaid fee',
        note: 'Real orders are executed through the secure trading service. Simulation funds stay separate.',
        cryptoOnly: 'Real trading is only available for Cryptocurrencies.',
        cryptoOnlyDetail: 'Binance Spot supports 21 crypto pairs, including BTC, ETH, SOL, BNB, XRP, ADA, DOGE, LINK, AVAX, DOT, TRX, LTC, BCH, NEAR, APT, SUI, ARB, OP, ATOM, INJ and PEPE.',
      },
      errors: {
        insufficient_funds: 'Not enough credits in Alpha Vault.',
        insufficient_vant_reserve: 'VANT Reserve balance is too low. Top up to settle the performance fee.',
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
        badge2: 'Independent',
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
        independent: {
          title: 'Independent platform',
          desc:
            'BlackVant operates as an independent market intelligence platform and is not affiliated with any financial institution, broker, or investment fund.'
        },
        transparency: {
          title: 'Transparent by design',
          desc:
            'Our models, fees, and risk controls are documented and auditable, so every signal and decision can be traced.'
        },
        note: 'Product availability may vary by jurisdiction.'
      },
      disclaimer: {
        title: 'Important disclaimer',
        body:
          'BlackVant is an independent market intelligence platform. Not affiliated with any financial institution. Not financial advice. BlackVant provides market intelligence software and technology infrastructure. Nothing on this page constitutes financial, investment, legal, or tax advice, or an offer to buy or sell any asset. Trading involves substantial risk, including loss of capital. Past performance and simulated results are not guarantees of future results.'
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
      mute: 'Mute alert pop-ups',
      unmute: 'Unmute alert pop-ups',
      muted: 'Muted',
      batchToast: '🔔 {{count}} New Radar Alerts detected. Click to view.',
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
      terminalTitle: 'AI Terminal',
      close: 'Close chat',
      empty: 'Ask anything about the market, indicators, Radar alerts, or recent news.',
      placeholder: 'Type a message…',
      send: 'Send',
      stop: 'Stop',
      clear: 'Clear conversation',
      expand: 'Expand chat',
      minimize: 'Minimize chat',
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
      EURUSD: 'Euro (EUR/USD)',
      GBPUSD: 'British Pound (GBP/USD)',
      USDJPY: 'US Dollar/Japanese Yen (USD/JPY)',
      AUDUSD: 'Australian Dollar (AUD/USD)',
      USDCAD: 'US Dollar/Canadian Dollar (USD/CAD)',
      USDCHF: 'US Dollar/Swiss Franc (USD/CHF)',
      NZDUSD: 'New Zealand Dollar (NZD/USD)',
      GBPJPY: 'British Pound/Japanese Yen (GBP/JPY)',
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
      PEPEUSD: 'Pepe (PEPE/USD)',
      TONUSD: 'Toncoin (TON/USD)'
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

export const translations = { en };
