# PHASE 1 AUDIT REPORT — BLACKVANT
**Project:** BLACKVANT — Independent AI Market Intelligence Platform  
**Date:** 2026-12-20  
**Branch:** `phase1-positioning-conversion-revamp`  
**Status:** Non-destructive audit (no source modified)

---

## 1. EXECUTIVE SUMMARY

BLACKVANT is a production FinTech SPA (Vite + React 19 + TypeScript + Tailwind) deployed at https://blackvant.space.

**Core positioning problem:** The homepage (`/`) renders `BlogPage` ("The Daily Signal"), an editorial/news publication. The product landing page (`/platform`) is a separate VC/investor pitch. Visitors arriving at the root see market editorial content first, not the actual AI market intelligence product. Product and editorial identities are conflated, and several performance/security claims appear unverified against the codebase.

**Supabase Auth** is preserved intact; no DB/schema/RLS changes are proposed in Phase 1.

---

## 2. FRONTEND ARCHITECTURE

| Layer | Technology | Notes |
|-------|-----------|-------|
| Build tool | Vite 8 | `base: '/'`, SPA |
| Framework | React 19 + TypeScript | Strict TS via project references (`tsc -b`) |
| Styling | Tailwind CSS v3 + CSS variables (`index.css`) | Design tokens: `--bv-bg-base` (#07070A), `--bv-bg-panel` (#151821), gold #FFB800, Inter + Orbitron |
| State | Zustand | `useAuthStore`, `useLangStore`, `useThemeStore`, `useMarketStore`, `useTreasury`, `useAffiliate`, `useChat`, `useRadar`, `useLiveMetrics`, `useBinanceData`, `useMetalData`, `useForexData`, `useLiveSignal` |
| Animations | Framer Motion | `motion`, `AnimatePresence`, `useReducedMotion` |
| Icons | Lucide React | |
| Charts | Lightweight Charts (TradingView) | `ChartPanel`, candlestick |
| Data fetching | `@tanstack/react-query` | |
| i18n | Custom zustand store | English locked at runtime; id/zh/es translation files exist but are NOT imported |
| Tests | Vitest | Unit + component + backend (PGlite) |

### Key source directories
- `src/pages/` — 10 page components (see Routing section)
- `src/components/` — shared UI (Header, AppHeader, Sidebar, AuthScreen, ChatPanel, ChartPanel, NewsPanel, AlphaVault, Treasury, etc.)
- `src/components/landing/` — LandingPage sections (Hero, Metrics, ProblemSolution, TechSecurity, Affiliate, InvestorForm, DashboardMockup, LiveHeroChart, LandingNav, LandingFooter, SectionHeading, motion)
- `src/services/` — binanceService, metalService, twelveDataService, newsService, chatService, radarService, paymentService, realTradingService, adminService, withdrawalService
- `src/hooks/` — market/auth/chart/data hooks
- `src/lib/` — supabase client, blog utils, referral utils
- `src/i18n/` — translations.ts (EN app copy + landing.ts EN/id/zh/es)
- `src/types/` — market, blog, news, etc.
- `src/utils/` — indicators (RSI/MACD/MA), signals + unit tests

---

## 3. BACKEND ARCHITECTURE

| Component | Technology | Notes |
|-----------|-----------|-------|
| Auth | Supabase Auth (client `@supabase/supabase-js`) | Email/password; `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` baked at build; runs "disabled" (open) if env missing |
| Database | Supabase Postgres | Migrations in `supabase/migrations/` (phases 12–26); bundles in `supabase/apply/` |
| RLS | Row Level Security | 3-layer model: GRANT column-level + RLS row-level + trigger guard on `profiles.role` |
| RPC | SECURITY DEFINER | Treasury transfers (`treasury_transfer`), affiliate rewards, admin actions, auto-trade charges |
| AI chat proxy | Cloudflare Worker `blackvant-groq` | DeepSeek API key server-side; `/api/deepseek` dev proxy |
| Payments | Cloudflare Worker `blackvant-payments` | Dodo (card/Apple Pay), NOWPayments (crypto) webhooks |
| Auto-trade | Cloudflare Worker `blackvant-autotrade` | Binance API keys AES-256-GCM encrypted; pay-per-trade 30 credits; real execution where `VITE_REAL_TRADING_API_URL` configured |

### Database artifacts (preserved — no Phase 1 changes)
- `profiles`, `ledger`, `treasury` (vant_reserve, core_node, alpha_vault, settlement_vault), `active_bots`, `auto_trade_positions`, `binance_api_keys`, `auto_trade_subscriptions`, `platform_settlement_vault`, `platform_ledger`, `admin_audit_log`, `dodo_payments`, `affiliate_reward_events`, `system_stats`
- Migrations through `20261023120000_block_vault_to_reserve.sql`

### Backend docs preserved
- `API_CONTRACT.md`, `AUTOTRADE.md`, `DODO_PAYMENTS.md`, `SUBSCRIPTION.md`, `FOREX.md`, `supabase/README.md`

---

## 4. ROUTING STRUCTURE (`src/App.tsx` — custom SPA router, no react-router)

| Path | Page | Access | Notes |
|------|------|--------|-------|
| `/` | `BlogPage` | Public | **"The Daily Signal" editorial — currently the homepage** |
| `/blog/:slug` | `BlogPostPage` | Public | Article detail |
| `/blog` | Redirect → `/` | Public | Legacy redirect |
| `/platform` | `LandingPage` | Public | VC/investor product pitch (features, metrics, tech, affiliate, investor form) |
| `/about` | `AboutPage` | Public | Brand authority page |
| `/affiliate` | `AffiliatePage` | Public | Affiliate programme (embeds `Affiliate` landing section) |
| `/login` | `AuthScreen` | Public | Sign in / sign up / password reset (Supabase) |
| `/app` | `DashboardPage` | Protected | Trading dashboard (chart, AI, radar, chat, news) |
| `/treasury` | `TreasuryPage` | Protected | 4-wallet treasury, top-up, withdrawal, ledger |
| `/alpha-vault` | `AlphaVaultPage` | Protected | Simulation + real trading (API) |
| `/admin` | `AdminPage` | Protected (admin role) | Founder console |
| `/privacy`, `/terms` | `LegalPage` | Public | Legal documents |
| other | `NotFoundScreen` | Public | 404 |

**Navigation discrepancy:** Homepage (`/`) is editorial; product lives at `/platform` and `/app`. No unified product-first navigation exists.

---

## 5. EXISTING COMPONENTS (inventory)

**Landing (`src/components/landing/`):**
- `LandingNav` — nav links Platform/Blog/About/Affiliate, Sign In, Launch Terminal (/app); mobile drawer; aria-expanded/aria-controls present
- `Hero` — VC pitch hero ("Signal, Not Noise. The Future of AI Fintech."), CTA "Explore Pitch Deck" (anchor `#traction` — dead), trust points: SOC 2 ready / GDPR aligned / Auditable by design
- `Metrics` — "Proof of traction": TAM, Latency, Accuracy (87.4% predictive win rate, "backtested across 24 months"), Security (bank-grade & GDPR); disclaimer: "Illustrative performance metrics"
- `ProblemSolution` — legacy systems vs BlackVant AI; "Sub-50ms signal-to-execution", "40+ features", "12+ live feeds"
- `TechSecurity` — Zero-Trust Architecture; compliance: "SOC 2 Type II ready, GDPR aligned, ISO 27001 aligned"; "Independent penetration testing · Quarterly access reviews"
- `Affiliate` — 4-tier empire (90/10%, 10/3%, 5/2%, 2/1%); founding badge 100 slots
- `InvestorForm` — investor one-pager email draft ("accredited and professional investors only")
- `DashboardMockup` — illustrative terminal (87.4% confidence, 42ms latency, "Illustrative interface · Simulated figures")
- `LiveHeroChart` — illustrative gold chart
- `SectionHeading`, `motion.ts` — shared helpers

**Shared (`src/components/`):**
- `Header` — app header (timeframe selector, live price, connection status, theme, user menu) — used inside `/app`
- `AppHeader` — compact header for non-trading pages (back to /app, logo, theme, user menu)
- `AuthScreen` — Supabase sign in/sign up/reset
- `ChatPanel`, `AIPanel`, `RadarPanel`, `NewsPanel`, `ChartPanel`, `MetricsTable`, `TickerTape`, `LivePrice`, `LiveClock`, `EconomicCalendar`, `PredictionLog`, `MarketHeatmap`, `WatchlistItem`, `CoinIcon`, `ThemeToggle`, `UserMenu`, `BottomNav`, `Toast`, `ErrorBoundary`, `NotFoundScreen`, `LoadingScreen`
- `alpha-vault/` — Simulation tab + Real Trading (API) tab
- `landing/AffiliateModal.tsx` — affiliate modal (invite link, tiers, stats)

---

## 6. HOMEPAGE IMPLEMENTATION

**Current `/` = `BlogPage` ("The Daily Signal"):**
- Masthead: "The Daily Signal · BlackVant Research", date ticker
- Hero: "Markets, decoded." — editorial briefing
- Lead story + latest briefings archive (from `public/blog/*.md`)
- CTA card → `/app` ("Live market terminal", "Trade the signal, not the story") and `/about`
- Footer `LandingFooter`
- SEO: title "The Daily Signal — Crypto, Gold & Macro Briefings | BlackVant"; OG/Twitter set; canonical `/`

**Mismatch:** The brand tagline "Signal, Not Noise." appears, but the page is a news publication, not a product. The Daily Signal dominates the entire brand identity. Product CTAs are secondary.

**Working product CTAs on homepage:** `/app` link present (renders DashboardPage if authed, AuthScreen if not). No separate registration flow — good (rule 12 satisfied).

---

## 7. PRODUCT LANDING PAGE (`/platform` = `LandingPage`)

- VC/investor-oriented: Hero, Metrics (traction), Problem/Solution, Tech/Security, Affiliate, InvestorForm
- SEO: `t('landing.seo.title/description')` — "BlackVant — Signal, Not Noise. The Future of AI Fintech."
- Unverified claims present:
  - 87.4% predictive win rate (Metrics accuracy) — labelled "Illustrative performance metrics... backtested"
  - 42ms execution latency (DashboardMockup ariaLabel)
  - 1.2M signals/day (tech stats)
  - 20+ markets, 12+ live feeds, 40+ features (tech stats)
  - Sub-50ms signal-to-execution (ProblemSolution)
  - SOC 2 Type II ready / GDPR / ISO 27001 aligned (tech security compliance)
  - "Bank-grade posture"
- Classification needed per requirement 6 (A–E). None of these are verified operational in the frontend code.

---

## 8. AUTHENTICATION SYSTEM

- Supabase Auth via `src/lib/supabase.ts` + `src/store/useAuthStore.ts`
- Status: `loading` | `authenticated` | `unauthenticated` | `disabled`
- **No `.env` file exists** → `isSupabaseConfigured` = false → app runs in **disabled/open mode** (no login required). `/login` renders AuthScreen but Supabase calls are no-ops.
- Protected routes (`/app`, `/treasury`, `/alpha-vault`, `/admin`) redirect to AuthScreen when unauthenticated.
- Email confirmation enabled by default; sign-up without confirmation shows `check_email`.
- Referral code passed via `localStorage` at sign-up → DB trigger fills `referred_by` + 100 credits Core Node + ledger `affiliate_bonus`.

**Preservation:** Auth is fully preserved in Phase 1. No changes to `useAuthStore` or Supabase client.

---

## 9. SUPABASE INTEGRATION & DATABASE

- Client: `createClient(VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY)` with `persistSession`, `autoRefreshToken`, `detectSessionInUrl`
- Anon key is public; service_role NEVER in frontend
- Migrations: 27 files, phases 12–26 (admin foundation, affiliate 4-tier/cash tiers/founding badge, auto-trade engine, VANT Reserve USD, Dodo/NOWPayments, bot hardening)
- RLS: `authenticated` can SELECT + UPDATE display_name on `profiles`; role changes guarded by trigger
- SECURITY DEFINER RPCs: `treasury_transfer`, `deduct_ai_credit`, `apply_affiliate_rewards`, `bot_start`/`bot_stop`/`bot_update_pnl`, admin RPCs
- Tests: `supabase/tests/` run against PGlite (Postgres 16 WASM) with stubbed `auth.uid()`

**Preservation:** No DB/schema/RLS/migration changes in Phase 1 (rules 1–3, 13).

---

## 10. PAYMENT INFRASTRUCTURE

| Provider | Endpoint | Method | Notes |
|----------|----------|--------|-------|
| Dodo | `POST /api/dodo/checkout` | Card / Apple Pay | `dodo_topup()` service_role RPC; credits subtotal pre-tax; idempotent via `payment_id` |
| NOWPayments | `POST /api/nowpayments/invoice` | Crypto | `credit_topup()` RPC; `amount_usd` not credits; idempotent |

- Treasury: 4 wallets (VANT Reserve USD, Core Node credits, Alpha Vault credits, Settlement Vault USD)
- Rate: $1.00 = 50 credits; min top-up $2.00; Reserve→Core min $5 (250 cr); Reserve→Alpha min $10 (500 cr)
- Alpha Vault → Reserve transfer blocked (`transfer_not_allowed`)
- Withdrawals: affiliate commissions via USDT/USDC/bank, min $10, founder review

**Preservation:** Payment integrations untouched (rule 4). Credit balances and transaction records preserved (rule 5). Affiliate referral tracking/commission logic preserved (rule 6).

---

## 11. CREDIT SYSTEM

- Welcome bonus: 50 credits Core Node
- Referral signup: +10 credits referred user (tiered migration); legacy +100
- Affiliate top-up bonus: +90 credits (Tier 1 direct)
- AI usage: `deduct_ai_credit()` per chat
- Auto-trade: 30 credits/trade real; 5 credits/signal
- P&L: simulation profit capped at lifetime 500 credits (`profiles.simulation_profit_credited`)

**Preservation:** Untouched (rule 5).

---

## 12. AFFILIATE SYSTEM

- Unique 8-char `referral_code` per user (DB trigger)
- Invite link: `https://blackvant.space/?ref=CODE`
- 4 tiers: Direct (90 cr + 10% cash), Squad (10 cr + 3%, req 3 active directs), Legion (5 cr + 2%, req 10 L1 + 5 L2), Empire (2 cr + 1%, req founding badge)
- Founding Affiliate badge: first 100 with ≥10 successful referral top-ups
- Cash commission → `settlement_vault` (USD); credits → `core_node`
- `get_affiliate_stats()` RPC (production only)
- UI: `AffiliateModal`, `AffiliateEmpireMap`, `Affiliate` landing section

**Preservation:** Commission percentages, reward quantities, referral logic unchanged (rule 6, requirement 8).

---

## 13. API INTEGRATIONS

| Service | Purpose | Status | Key exposure |
|---------|---------|--------|--------------|
| Binance (REST + WS) | Crypto spot/futures prices, klines | Public API, no key | `api.binance.com`, `wss://stream.binance.com:9443` |
| Binance Futures | XAU/USD via PAXG, metals futures | Public | `fapi.binance.com` |
| gold-api.com | XAG/XAU spot (no key) | Free | `api.gold-api.com` |
| metals.live | Silver spot fallback | Free | `api.metals.live` |
| Twelve Data | Forex (EURUSD etc.) | 8 credits/min free plan | via `/api/forex` proxy (server-side key) |
| DeepSeek | AI chat | Via Cloudflare Worker `blackvant-groq` | Key server-side only |
| Cointelegraph/CoinDesk/Bloomberg RSS | News | Public RSS via allorigins proxy | CORS proxy |
| Dodo / NOWPayments | Payments | Server-side webhooks | |
| Supabase | Auth + DB | Client anon key | Public key only |

**Live data available for homepage market overview:**
- BTC/USD — Binance spot (live WebSocket)
- ETH/USD — Binance spot (live WebSocket)
- XAU/USD — Binance PAXG/USDT (live WebSocket)
- XAG/USD — gold-api.com spot (live, no key); candles synthetic-anchored

No forex/metal candle history is live without Twelve Data key (not configured in this repo — no `.env`).

---

## 14. EXISTING SEO METADATA

**`index.html` (root fallback):**
- Title: "The Daily Signal — Crypto, Gold & Macro Briefings | BlackVant"
- Description: BlackVant Daily Signal AI-powered market news
- Canonical: `https://blackvant.space/`
- OG/Twitter: set, og-image.png 1200×630
- Robots: index, follow

**Per-page via `useSeo` hook:** sets title, description, og:*, twitter:*, canonical, robots, JSON-LD Organization (when `organization` passed), article:published_time for articles

**BlogPostPage:** uses `useSeo` with `type: 'article'` and NewsArticle structured data? Need to verify (BlogPostPage modified in working tree).

**Sitemap:** `public/sitemap.xml` (7 core pages + 7 blog posts), regenerated by `scripts/generate-sitemap.mjs` in `prebuild`
**robots.txt:** allows /, disallows /app /treasury /alpha-vault /login; allows AI bots; sitemap reference

**URLs to preserve:** `/`, `/platform`, `/about`, `/affiliate`, `/blog/:slug`, `/privacy`, `/terms`, `/login`, `/app`

---

## 15. DESIGN TOKENS & RESPONSIVE BREAKPOINTS

**Colors (`tailwind.config.js` + `index.css`):**
- bg-base: #07070A (Vantablack)
- bg-panel: #151821
- bg-hover: #1E2329 (30 35 41)
- bg-border: #1F2937 (31 41 55)
- text-primary: #EAECEF (234 236 239)
- text-secondary: #848E9C
- text-tertiary: #5E6673
- accent-primary (gold): #FFB800
- accent-hover: #E0A500
- up: #0ecb81, down: #f6465d

**Typography:** Inter (body/headings), Orbitron (display, `fontFamily.display`)

**Breakpoints (Tailwind defaults):** sm 640, md 768, lg 1024, xl 1280

**Mobile:** `BottomNav` (chart/metrics/chat/alerts/trading), hamburger menu in `LandingNav` with Escape key handling, `aria-expanded`/`aria-controls` on menu button

---

## 16. EXISTING PRODUCTION FEATURES (inventory)

1. **Market data:** live Binance WebSocket crypto prices; PAXG/USDT gold proxy; silver spot via gold-api.com; forex via Twelve Data (key not configured)
2. **Chart:** Lightweight Charts candlestick, timeframe selector 1m–1d
3. **AI chat:** DeepSeek via `/api/deepseek` proxy (worker in prod); credit-gated
4. **Radar AI:** pattern scanning (RSI/MACD crosses, breakouts, volume spikes)
5. **News:** RSS feed panel (Cointelegraph, CoinDesk, Bloomberg)
6. **Economic calendar:** TradingView widget
7. **Alpha Vault:** simulation bot (Safe Haven / Momentum Scalper / Degen Alpha) + Real Trading (API) tab with Binance keys
8. **Treasury:** 4 wallets, top-up (Dodo/NOWPayments), withdrawal, ledger
9. **Auth:** Supabase sign in/up/reset
10. **Affiliate:** 4-tier referral, founding badge, stats modal
11. **Blog:** 7 articles, markdown, virtual manifest, Next/prev navigation
12. **Admin:** user search, add credits, audit log (role-gated)

---

## 17. CLAIMS VERIFICATION (Requirement 6 — /platform)

| Claim | Location | Evidence in code | Classification |
|-------|----------|------------------|----------------|
| 87.4% predictive win rate | `landing.ts` metrics.accuracy + dashboard ariaLabel | Labelled "Illustrative performance metrics... backtested across 24 months"; no backtest code in repo | D. ILLUSTRATIVE (labelled) |
| 42ms execution latency | `landing.ts` dashboard ariaLabel | No latency measurement code | D. ILLUSTRATIVE |
| 1.2M signals/day | `landing.ts` tech stats | No signal generation pipeline in frontend | D. ILLUSTRATIVE |
| 20+ markets | `landing.ts` tech stats | 16 assets in types + forex list; no market count source | D. ILLUSTRATIVE |
| 12+ market feeds | `landing.ts` tech ingest chip | Binance + gold-api + Twelve Data = 3 feeds | D. ILLUSTRATIVE |
| 40+ analytical features | `landing.ts` tech reason chip | No feature inventory | D. ILLUSTRATIVE |
| SOC 2 / GDPR / ISO 27001 | `landing.ts` tech security compliance; Hero trust | No audit evidence, no SOC 2 report in repo | E. PLANNED / NOT VERIFIED (do not claim certification) |
| Sub-50ms signal-to-execution | `landing.ts` problem solution | No measurement | D. ILLUSTRATIVE |
| "Bank-grade posture" | `landing.ts` metrics security | Marketing language, no evidence | D. ILLUSTRATIVE |

**Decision:** Do not delete claims without documenting. Re-label unverified claims as illustrative/planned; remove certification claims (SOC 2/ISO) where no documentary evidence exists; keep backtest-labelled accuracy with its existing disclaimer.

---

## 18. IDENTIFIED MISMATCHES & CONVERSION ISSUES

1. **Homepage is editorial, not product:** `/` = BlogPage (The Daily Signal). Product value prop hidden behind `/platform` and `/app`.
2. **Dead CTA:** Hero CTA "Explore Pitch Deck" links to `#traction` (anchor that doesn't exist on current BlogPage; on LandingPage `#traction` isn't an id either — Metrics section has no id).
3. **Investor form dominates landing:** `InvestorForm` (accredited investor one-pager) is a primary section on `/platform`, inappropriate for a product-led homepage.
4. **Unclear distinction:** Editorial (Blog) and product (Landing/Platform) not visually or structurally separated in nav.
5. **Homepage CTAs:** Primary CTA should go to a functioning route — `/app` works (renders Dashboard or AuthScreen). `/login` works.
6. **Market overview:** None exists on homepage. Real data available for BTC, ETH, XAU (live), XAG (spot live via gold-api).
7. **About page:** Generic institutional language ("institutional-grade", "predictive analytics", "hybrid auto-trade infrastructure") with unverified claims.
8. **Affiliate prominence:** `Affiliate` section is a full section on `/platform` landing; affiliate should be a supporting channel.
9. **SEO:** Homepage metadata describes "The Daily Signal" not BLACKVANT product.
10. **Trust claims:** SOC 2 / GDPR / ISO claims on landing hero without evidence.

---

## 19. PRESERVATION CHECKLIST (rules 1–14)

| Rule | Status in Phase 1 |
|------|-------------------|
| 1 Preserve Supabase Auth | Untouched |
| 2 Preserve DB schema/migrations | Untouched |
| 3 Preserve RLS policies | Untouched |
| 4 Preserve payment gateways | Untouched |
| 5 Preserve credit balances/transactions | Untouched |
| 6 Preserve affiliate logic/commissions | Untouched |
| 7 Preserve user accounts | Untouched |
| 8 Preserve API integrations | Untouched |
| 9 Never expose keys/secrets | No keys in frontend code |
| 10 Don't delete production features | None deleted |
| 11 No mock backend | None introduced |
| 12 No fabricated functionality | None |
| 13 No DB changes without doc | None planned |
| 14 No prod deploy without auth | Not deploying |

---

## 20. BLOCKERS & OPEN QUESTIONS

1. **No `.env` file:** Supabase not configured locally; auth runs disabled. `/app` and `/login` render but Supabase calls are no-ops. Primary CTA to `/app` remains valid as a route.
2. **Twelve Data API key not present:** Forex live prices unavailable locally; homepage market overview limited to Binance (BTC/ETH/XAU) + gold-api (XAG spot). Forex not displayed unless key configured.
3. **`get_affiliate_stats()` RPC:** exists only in production DB, not in repo; affiliate modal may show zeros locally. Not a Phase 1 blocker (UI preserved).
4. **`#traction` anchor:** Hero CTA target needs verification on restructured pages.

---

## 21. RECOMMENDED NEXT STEPS (Implementation Plan)

See `PHASE1_IMPLEMENTATION_PLAN.md`. High-level:
1. Rewrite `/` homepage as product-first (hero, market overview, intelligence system, how it works, research, trust, conversion) while keeping Daily Signal accessible.
2. Restructure navigation: Product / Research / Markets / About / Partners + Sign In / Launch Terminal.
3. Re-message `/platform` around actual product capabilities; qualify unverified claims.
4. Re-write `/about` with evidence-based, non-generic copy.
5. Polish `/affiliate` presentation without changing business logic.
6. Update SEO metadata for new positioning; preserve URLs/slugs.
7. Run `npm run build`, `npm run lint`, `npm test`.

---

**End of audit.** No source files were modified during this audit.
