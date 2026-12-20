# PHASE2_UIUX_AUDIT.md

BLACKVANT — Phase 2 UI/UX Design Audit
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Status: STAGE 1 — Audit complete

---

## 1. EXECUTIVE SUMMARY

Phase 1 established positioning (product-first homepage, unified ProductNav, qualified claims on /platform and /about, affiliate FAQ). Phase 2 must now raise visual quality, interaction quality, responsive behaviour, usability and design consistency across all screens (360px–1920px) without removing production functionality or modifying backend business logic.

This audit documents existing design problems, duplicated components, spacing inconsistencies, mobile layout issues, and unnecessary UI complexity found during inspection of the repository at `/workspaces/blackvant-app`.

---

## 2. TECHNOLOGY STACK

| Layer | Tool | Version | Notes |
|---|---|---|---|
| Framework | React | 19.2.8 | No React Router — path-based routing in App.tsx |
| Styling | Tailwind CSS | 3.4.17 | Config in `tailwind.config.js`, tokens in `src/index.css` |
| Animations | Framer Motion | 14.4.0 | Used on public pages, minimal on dashboard |
| Charts | lightweight-charts | 5.2.1 | Single candlestick series, dark/light palette |
| Icons | lucide-react | 1.57.0 | Consistent icon library |
| State | Zustand | 5.0.15 | Auth, market, radar, credit, theme stores |
| Data queries | TanStack Query | 5.104.3 | Used in some hooks |
| Auth | Supabase JS | 2.118.0 | Auth only; no DB schema changes in Phase 2 |
| Build | Vite | 8.3.0 | Rolldown bundler, prerender script for static HTML |
| Lint | oxlint | 1.81.0 | No ESLint/Prettier configured |
| Test | vitest | 5.0.5 | 73 tests passing |

---

## 3. DESIGN TOKENS (CURRENT)

### Colours (`src/index.css` + `tailwind.config.js`)

| Token | Dark | Light | Usage |
|---|---|---|---|
| `--bv-bg-base` | #07070A | #F9FAFB | Page background |
| `--bv-bg-panel` | #151821 | #FFFFFF | Card/surface background |
| `--bv-bg-hover` | #1E2329 | #F3F4F6 | Hover states |
| `--bv-bg-border` | #1F2937 | #E2E8F0 | Borders, dividers |
| `--bv-text-primary` | #EAECEF | #0F1742 | Primary text |
| `--bv-text-secondary` | #848E9C | #475569 | Secondary text |
| `--bv-text-tertiary` | #5E6673 | #64748B | Tertiary/muted text |
| accent-primary | #FFB800 | #B8860B | Gold — brand primary |
| accent-up | #0ECB81 | same | Positive market movement |
| accent-down | #F6465D | same | Negative market movement |
| accent-ai | #FFB800 | same | AI-related elements |

### Typography

| Token | Value | Usage |
|---|---|---|
| Body | Inter, system-ui, sans-serif | All body text |
| Display | Orbitron, Inter, system-ui | Headlines, logo wordmark |

### Spacing

- No centralised spacing scale. Components use ad-hoc Tailwind values (p-4, p-5, p-6, gap-3, gap-6, mt-10, etc.)
- No consistent section padding (py-20, py-24, py-28, py-14, py-16 all appear)
- No consistent container max-width (max-w-7xl used everywhere, but some sections use max-w-2xl, max-w-4xl, max-w-5xl)

### Border Radius

- Inconsistent: rounded-md, rounded-lg, rounded-xl, rounded-2xl, rounded-full all used without a clear scale

### Shadows

- Inconsistent: shadow-2xl, shadow-[0_0_38px_-8px_...], shadow-[0_0_44px_-28px_...], custom arbitrary values

---

## 4. ARCHITECTURE & ROUTING

### Routes

| Path | Page | Auth | Notes |
|---|---|---|---|
| `/` | HomePage | Public | Product-first homepage (Phase 1) |
| `/research` | BlogPage | Public | Editorial "The Daily Signal" |
| `/blog` | Redirect → /research | Public | Legacy redirect |
| `/blog/:slug` | BlogPostPage | Public | Article detail |
| `/platform` | LandingPage | Public | Product detail page |
| `/about` | AboutPage | Public | About |
| `/affiliate` | AffiliatePage | Public | Affiliate programme |
| `/login` | AuthScreen | Public | Sign in / sign up / reset |
| `/app` | DashboardPage | Protected | Main dashboard |
| `/treasury` | TreasuryPage | Protected | Wallet / transfers |
| `/alpha-vault` | AlphaVaultPage | Protected | Auto-trade simulation |
| `/admin` | AdminPage | Protected | Admin console |
| `/privacy`, `/terms` | LegalPage | Public | Legal |

### Routing concerns

- No React Router — simple `if/else` path matching in App.tsx. Works but does not support nested layouts, route transitions, or code-splitting by route.
- `BlogPostPage` still uses `LandingNav` (not `ProductNav`) — navigation inconsistency.
- `LandingFooter` links to `/` (blog) — should be `/research`.
- `ProductNav` and `LandingNav` are near-duplicates (same structure, different labels/i18n). Should be unified into one component with variant props.

---

## 5. COMPONENT INVENTORY

### Public page components

| Component | File | Status |
|---|---|---|
| ProductNav | src/components/layout/ProductNav.tsx | Created Phase 1, used on HomePage, LandingPage, AboutPage, AffiliatePage, BlogPage |
| LandingNav | src/components/landing/LandingNav.tsx | Legacy, still used by BlogPostPage |
| LandingFooter | src/components/landing/LandingFooter.tsx | Used on all public pages |
| SectionHeading | src/components/landing/SectionHeading.tsx | Used on most public pages |
| Affiliate (landing section) | src/components/landing/Affiliate.tsx | Used on AffiliatePage |
| Hero (unused) | src/components/landing/Hero.tsx | Not imported anywhere |
| LiveHeroChart (unused) | src/components/landing/LiveHeroChart.tsx | Not imported anywhere |
| ProblemSolution (unused) | src/components/landing/ProblemSolution.tsx | Not imported anywhere |
| TechSecurity (unused) | src/components/landing/TechSecurity.tsx | Not imported anywhere |
| DashboardMockup (unused) | src/components/landing/DashboardMockup.tsx | Not imported anywhere |
| Metrics (unused) | src/components/landing/Metrics.tsx | Not imported anywhere |
| InvestorForm (unused) | src/components/landing/InvestorForm.tsx | Not imported anywhere |

**Issue**: 7 unused landing components. Should be removed or repurposed.

### Dashboard components

| Component | File | Notes |
|---|---|---|
| Header | src/components/Header.tsx | Dashboard top bar — logo, symbol, timeframe, connection, theme, user |
| Sidebar | src/components/Sidebar.tsx | Drawer (mobile) / column (desktop) — watchlist, heatmap toggle |
| BottomNav | src/components/BottomNav.tsx | Mobile bottom nav — menu, chart, metrics, chat, alerts |
| ChartPanel | src/components/ChartPanel.tsx | lightweight-charts candlestick, no empty/error states |
| MetricsTable | src/components/MetricsTable.tsx | RSI, MACD, MA20, MA50, volume — inline Tailwind |
| AIPanel | src/components/AIPanel.tsx | AI signal, confidence, sentiment, score |
| RadarPanel | src/components/RadarPanel.tsx | Alert list with priority badges |
| ChatPanel | src/components/ChatPanel.tsx | AI chat with streaming, expanded/collapsed |
| NewsPanel | src/components/NewsPanel.tsx | Not reviewed in detail |
| EconomicCalendar | src/components/EconomicCalendar.tsx | Not reviewed in detail |
| TickerTape | src/components/TickerTape.tsx | Desktop ticker |
| MobileMarketBar | src/components/MobileMarketBar.tsx | Bloomberg-style mobile market strip |
| WatchlistItem | src/components/WatchlistItem.tsx | Sidebar watchlist row |
| MarketHeatmap | src/components/MarketHeatmap.tsx | Grid view of assets |
| PredictionLog | src/components/PredictionLog.tsx | Not reviewed in detail |
| AppHeader | src/components/AppHeader.tsx | Used on TreasuryPage, AlphaVaultPage |
| ThemeToggle | src/components/ThemeToggle.tsx | Dark/light toggle |
| UserMenu | src/components/UserMenu.tsx | User profile + sign out |
| Toast | src/components/Toast.tsx | Toast component |
| ToastContainer | src/components/ToastContainer.tsx | Toast container |
| AuthScreen | src/components/AuthScreen.tsx | Login/signup/reset |

---

## 6. IDENTIFIED PROBLEMS

### 6.1 No Design System

**Severity: High**

There is no shared design system. Every component uses inline Tailwind classes with ad-hoc values:

- No reusable Button component — buttons are inline `<button>`/`<a>` with Tailwind classes everywhere
- No reusable Card component — panels use `border border-white/[0.08] bg-white/[0.02] rounded-xl p-5` ad-hoc
- No reusable Input component — form inputs use inline classes
- No reusable Modal/Dialog component — modals are inline (ChatPanel dialog, TreasuryPage modals)
- No reusable Dropdown component — no dropdowns exist
- No reusable Tabs component — tabs are inline (DashboardPage right panel, AlphaVaultPage)
- No reusable Badge component — badges are inline spans
- No reusable Table component — tables are inline divs/lists
- No reusable Skeleton/Loading component — shimmer divs are inline
- No reusable Empty State component — empty states are inline
- No reusable Error State component — error states are inline
- No reusable Pagination component — no pagination exists
- No reusable Tooltip component — no tooltips exist
- No reusable Notification/Toast system used consistently — Toast exists but not integrated everywhere

### 6.2 Navigation Inconsistency

**Severity: Medium**

- `BlogPostPage` uses `LandingNav` instead of `ProductNav` — different visual treatment on article pages
- `ProductNav` and `LandingNav` are near-duplicates (same structure, different label sources)
- `LandingFooter` links to `/` instead of `/research` for the blog link
- No consistent active-state styling across nav variants

### 6.3 Mobile Experience

**Severity: High**

- Dashboard has BottomNav (mobile-only) but public pages have no mobile bottom nav
- ProductNav mobile drawer works but has no haptic/visual feedback beyond opacity
- ChartPanel on mobile shows last 50 candles but no touch-friendly timeframe controls in the chart header (timeframe is in Header, not near chart)
- Market cards on HomePage are 4-column grid on desktop, stack on mobile — acceptable but could use better mobile card density
- No mobile-specific CTA prominence — hero CTAs stack but don't adapt well to narrow screens
- Sidebar is a drawer on mobile, column on desktop — good, but watchlist items are small touch targets
- BottomNav touch targets: h-16 (64px) — meets 44–48px minimum

### 6.4 Typography Inconsistency

**Severity: Medium**

- Font sizes vary: text-[15px], text-sm, text-base, text-[13px], text-[11px], text-[10px], text-[9px], text-xs — no clear scale
- Line heights: leading-relaxed, leading-snug, leading-none, leading-[0.98], leading-[1.08] — no scale
- Orbitron used only on logo wordmark, not selectively on display headings as intended
- No tabular-nums consistency — some prices use tabular-nums, others don't
- Paragraph text sometimes too small (text-[10px], text-[11px]) for body content

### 6.5 Chart & Data Visualization

**Severity: Medium**

- ChartPanel has no loading skeleton beyond initial 50ms delay
- ChartPanel has no empty state when no candles exist (just renders empty chart)
- ChartPanel has no error state when data fetch fails
- Chart has no visible timeframe selector near the chart (timeframe is in Header, far from chart)
- Chart watermark logo is large (h-64/h-96) and could compete with data
- No chart tooltip customization beyond lightweight-charts defaults
- Price axis minimum width 64px — may clip on very narrow mobile

### 6.6 Color Usage

**Severity: Medium**

- RadarPanel priority badges use Tailwind defaults (yellow-600/30, orange-600/30, red-600/30) instead of brand accent-up/accent-down
- Some elements use `text-white/55` for body text — low contrast against #07070A (contrast ratio approximately 3.2:1, below WCAG AA 4.5:1 for normal text)
- Glowing shadows on hero CTAs (hover:shadow-[0_0_38px_-8px_rgba(255,184,0,0.65)]) — contradicts Phase 2 direction to avoid excessive glowing borders
- Gradient backgrounds on conversion section and AlphaVault tracker — decorative, not functional

### 6.7 Accessibility

**Severity: High**

- No visible focus-visible ring on interactive elements (buttons, links)
- Some buttons lack `type="button"` (form submits)
- `details`/`summary` FAQ on AffiliatePage — no animation, but functional
- Skip links exist on HomePage only, not all pages
- Color used as sole indicator in some status badges (no text fallback)
- No `prefers-reduced-motion` handling on all animations (MotionConfig `reducedMotion="user"` helps but not comprehensive)
- Touch targets: some sidebar icons are h-7/w-7 (28px) — below 44px minimum

### 6.8 Performance

**Severity: Medium**

- ChartPanel creates chart with 50ms setTimeout — delays first paint
- No image lazy-loading priorities on branding images
- No font loading optimization (Orbitron loads via CSS, may cause FOUT)
- Framer Motion used on all public page sections — could impact LCP on mobile
- No code-splitting by route (single bundle ~989KB JS)

### 6.9 Layout & Spacing

**Severity: Medium**

- Section padding inconsistent: py-20, py-24, py-28, py-14, py-16
- Container widths: max-w-7xl everywhere but some sections use max-w-2xl, max-w-4xl, max-w-5xl
- Grid gaps inconsistent: gap-4, gap-6, gap-8, gap-10, gap-12
- No consistent content width for readability (some paragraphs full width, some constrained)

### 6.10 Unused Components

**Severity: Low**

7 landing components are imported but not used anywhere: Hero, LiveHeroChart, ProblemSolution, TechSecurity, DashboardMockup, Metrics, InvestorForm. These add bundle size and maintenance overhead.

---

## 7. PAGE-BY-PAGE FINDINGS

### HomePage (`/`)
- Hero headline matches Phase 2 direction ("Understand the Market. Beyond the Noise.")
- Market snapshot cards exist with live/delayed/unavailable status — good
- 7 sections, well-structured
- No empty state for market data when all feeds unavailable
- No skeleton loading state for market cards

### Platform Page (`/platform`)
- Evidence-based copy, no unverified claims — good
- Standard card layout, could use more visual hierarchy
- No interactive elements beyond links

### About Page (`/about`)
- Evidence-based copy — good
- Mission section with two-column layout — good on desktop, stacks on mobile
- Technology section uses 6 cards in 3-column grid — good

### Affiliate Page (`/affiliate`)
- Tier cards with rates from source of truth — good
- FAQ section with details/summary — functional but no animation
- Could use better visual hierarchy on tier cards

### Research Pages (`/research`, `/blog/:slug`)
- BlogPage: editorial layout, featured story, archive grid — good
- BlogPostPage: reading progress bar, share actions, related articles, author methodology — good
- BlogPostPage uses LandingNav not ProductNav — inconsistency
- No category filter on archive (tags exist but no filter UI)
- No reading time distribution or estimated read time prominent enough

### Dashboard (`/app`)
- Header with symbol, timeframe, connection status — good
- ChartPanel prominent — good
- MetricsTable below chart — good on desktop, cramped on mobile
- Right panel with 5 tabs (AI, Radar, Chat, News, Calendar) — too many tabs for mobile
- BottomNav mobile navigation — good
- Sidebar drawer — good
- Ticker tape desktop only — good
- MobileMarketBar mobile only — good
- No clear visual separation between sections
- No empty/error states for chart or metrics

### Treasury Page (`/treasury`)
- Wallet cards with balances — good
- Transfer form — good
- Ledger list — good
- Top-up/withdraw modals — good
- Could use better visual hierarchy

### AlphaVault Page (`/alpha-vault`)
- Strategy selection cards — good
- Simulation controls — good
- Real trading panel — good
- Could use better visual hierarchy

### Auth Screen (`/login`)
- Clean centered form — good
- Theme toggle in corner — good
- No password strength indicator
- No social login (not required)

---

## 8. DESIGN DIRECTION FOR PHASE 2

Based on the Phase 2 brief:

1. **Build a reusable design system** — tokens + components
2. **Homepage UI/UX** — hero, market snapshot, product features, research section
3. **Research experience** — article pages, category distinction
4. **Dashboard** — improve existing, don't duplicate
5. **Mobile-first** — intentional mobile design at 360–1440px
6. **Responsive tables** — horizontal scroll or card transformation
7. **Interactions** — hover, focus, active, loading, toast states
8. **Accessibility** — WCAG 2.2 AA
9. **Performance** — LCP, CLS, INP, TTFB targets
10. **Application safety** — preserve all backend functionality

---

## 9. IMMEDIATE NEXT STEPS (STAGE 2 — DESIGN SYSTEM)

1. Create `src/design-system/` directory with:
   - `tokens.ts` — colour, spacing, typography, radius, shadow, breakpoint tokens
   - `components/` — Button, Card, Input, Modal, Dropdown, Tabs, Badge, Table, Skeleton, EmptyState, ErrorState, Toast, Tooltip, Pagination, MobileBottomNav
2. Unify `ProductNav` and `LandingNav` into one component
3. Fix `LandingFooter` blog link (`/` → `/research`)
4. Replace `BlogPostPage` `LandingNav` with `ProductNav`
5. Remove 7 unused landing components

---

## 10. FILES TO MODIFY/CREATE

**New:**
- `PHASE2_DESIGN_SYSTEM.md`
- `src/design-system/tokens.ts`
- `src/design-system/components/` (20 reusable components)
- `PHASE2_IMPLEMENTATION_REPORT.md`
- `PHASE2_QA_REPORT.md`

**Modify:**
- `src/components/layout/ProductNav.tsx` — unify with LandingNav
- `src/pages/BlogPostPage.tsx` — replace LandingNav with ProductNav
- `src/components/landing/LandingFooter.tsx` — fix blog link
- `src/pages/HomePage.tsx` — add skeleton/empty states, design system components
- `src/pages/DashboardPage.tsx` — visual consistency improvements
- `src/components/ChartPanel.tsx` — loading/empty/error states
- `src/components/Header.tsx` — focus states, touch targets
- `src/components/Sidebar.tsx` — touch targets, spacing

**Remove:**
- `src/components/landing/Hero.tsx` (unused)
- `src/components/landing/LiveHeroChart.tsx` (unused)
- `src/components/landing/ProblemSolution.tsx` (unused)
- `src/components/landing/TechSecurity.tsx` (unused)
- `src/components/landing/DashboardMockup.tsx` (unused)
- `src/components/landing/Metrics.tsx` (unused)
- `src/components/landing/InvestorForm.tsx` (unused)
