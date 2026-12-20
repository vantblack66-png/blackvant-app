# PHASE 1 IMPLEMENTATION PLAN — BLACKVANT
**Branch:** `phase1-positioning-conversion-revamp`  
**Based on:** `PHASE1_AUDIT.md`  
**Principle:** Improve the existing system; do not rebuild; no DB/schema/RLS/payment/auth changes.

---

## IMPLEMENTATION ORDER (per requirement 14)

STEP 5 → Create/update reusable design components  
STEP 6 → Implement homepage positioning and layout  
STEP 7 → Align Platform and About messaging  
STEP 8 → Improve Affiliate positioning  
STEP 9 → Improve navigation and conversion pathways  
STEP 10 → Test desktop/mobile responsiveness  
STEP 11 → Run build, lint, tests  
STEP 12 → Review changed files for regressions

---

## STEP 5 — Reusable design components

Create a shared product-navigation + section component layer under `src/components/product/` (new) and `src/components/layout/` (new), reusing existing design tokens (`--bv-*`, gold #FFB800, Inter/Orbitron). Do NOT modify existing `landing/` components unless needed.

New components:
- `src/components/layout/ProductNav.tsx` — Product / Research / Markets / About / Partners + Sign In / Launch Terminal; mobile drawer with Escape handling, `aria-expanded`/`aria-controls`, keyboard accessible.
- `src/components/layout/ProductFooter.tsx` — institutional footer (Product/Research/Company/Legal), contact mailto, privacy/terms, risk disclosure; preserves existing footer links.
- `src/components/layout/SectionHeading.tsx` (reuse pattern from landing) — eyebrow/heading/description.
- `src/components/product/MarketCard.tsx` — asset card: name, symbol, price, % change, timestamp, source, live/delayed/simulated badge.
- `src/components/product/MarketOverview.tsx` — grid of BTC/USD, ETH/USD, XAU/USD, XAG/USD with real data (Binance + gold-api) and data-source attribution.
- `src/components/product/IntelligenceSystem.tsx` — Section 3 (Neural Market Engine, Real-Time Data Infrastructure, Alpha Vault).
- `src/components/product/HowItWorks.tsx` — 4-step (Discover/Analyze/Monitor/Manage) with lucide icons.
- `src/components/product/ResearchSection.tsx` — research categories + featured/latest articles from `getAllPosts()`.
- `src/components/product/TrustSection.tsx` — institutional trust & transparency (no SOC 2 claims).
- `src/components/product/ConversionSection.tsx` — final CTA block.

Copy: all new English copy written directly (no i18n keys) for Phase 1 speed; existing `landing.ts` keys preserved for untouched pages.

---

## STEP 6 — Homepage (`/`) repositioning

**Route change in `App.tsx`:** `/` renders a new `HomePage` (product-first). `BlogPage` moves to `/research` (or remains reachable via `/` replaced). Requirement: Daily Signal must remain accessible. Decision: keep `/blog/:slug` article routes working; add `/research` as the editorial hub listing all posts; homepage links to `/research` as "Explore Research" CTA.

Wait — requirement says "Do not change article slugs or remove indexed content" and "Maintain all existing useful URLs." The homepage `/` must become product. The Daily Signal content moves to `/research`. `/blog/:slug` stays. `/blog` redirect → `/research` (was `/`). Update `_redirects` SPA fallback unaffected.

New `HomePage` structure (all from requirement 4):
1. Premium Hero — headline "Understand the Market. Beyond the Noise." / subhead "AI-Powered Intelligence for Crypto, Gold & Global Markets." / supporting copy / Primary CTA "Explore Market Terminal" → `/app` (verified route) / Secondary CTA "Explore Research" → `/research` / trust statement "Independent Market Intelligence · Risk-Focused Analysis".
2. Market Overview — BTC/USD, ETH/USD, XAU/USD, XAG/USD with live/delayed/simulated badge + source.
3. The BLACKVANT Intelligence System — Neural Market Engine / Real-Time Data Infrastructure / Alpha Vault (only claim live where verified).
4. How BLACKVANT Works — 4 steps with icons.
5. Research & Market Intelligence — categories (Crypto Intelligence, Precious Metals, Macro Intelligence, Trading & Risk, AI Financial Technology), featured + latest articles, real dates/authors/read time.
6. Trust & Transparency — independent status, AI methodology, data limitations, risk approach, security, privacy, terms links. No SOC 2 claims.
7. Final Conversion — "Make Better-Informed Market Decisions." / Primary "Explore BLACKVANT" → `/app` / Secondary "Contact Our Team" → mailto:support@blackvant.space.

SEO: use `useSeo` with new title/description reflecting product positioning; canonical `/`; Organization JSON-LD.

CTA rules: link to existing functioning routes (`/app`, `/research`, `/about`, `/login`). No fake registration/beta flow.

---

## STEP 7 — Platform (`/platform`) and About (`/about`) messaging

**`/platform` (LandingPage):** Re-organize around:
1. Product overview
2. Neural Market Engine
3. Real-time Data Infrastructure
4. Alpha Vault
5. AI analysis process
6. Risk management
7. Security architecture
8. Product availability
9. Beta access / demo contact (mailto)
10. Risk disclosure

Qualify claims per classification (A–E):
- 87.4% win rate → label illustrative/backtested, keep existing disclaimer, or re-label.
- 42ms latency → illustrative.
- 1.2M signals/day → illustrative.
- 20+ markets / 12+ feeds / 40+ features → illustrative.
- SOC 2 / GDPR / ISO 27001 → remove certification claims (no documentary evidence); keep "independent platform" + security practices description.

Keep existing `LandingPage` structure but rewrite copy; preserve SEO path `/platform`.

**`/about` (AboutPage):** Rewrite to communicate who BLACKVANT is, problem solved, why it exists, audiences, three pillars, independence, long-term tech direction. Evidence-based, no generic corporate language. Keep existing disclaimer + data & editorial standards sections. Preserve SEO path `/about` and existing meta keys where sensible (update copy via `landing.ts` `about.*` or direct strings).

---

## STEP 8 — Affiliate (`/affiliate`) positioning

Keep `AffiliatePage` + `Affiliate` landing section + 4-tier business logic unchanged (commission %, rewards, referral logic).

Improve:
- Content clarity, tier explanation, reward explanation
- Eligibility requirements
- Top-up commission conditions
- Payout transparency
- FAQ
- Mobile presentation

Make affiliate a supporting growth channel (secondary nav item "Partners" or keep "Affiliate" under Research/company), not primary identity. Do NOT change commission percentages or reward quantities.

---

## STEP 9 — Navigation & conversion pathways

**New navigation (ProductNav):**
- Logo (BLACKVANT)
- Product → `/platform` (or `/`)
- Research → `/research`
- Markets → `/` market overview (anchor) — no new unfinished destination; link to market overview section or `/platform#markets`
- About → `/about`
- Partners → `/affiliate`
- Right: Sign In → `/login`, Launch Terminal → `/app`

Mobile drawer: all destinations + Sign In + Launch Terminal. `aria-expanded`, `aria-controls`, Escape key.

**Conversion journey map (requirement 9):**
Visitor → Homepage → Product exploration → Research/Market intelligence → Terminal exploration → Sign in/sign up → First AI analysis → Returning user → Credit purchase

Identify and fix: broken CTAs, unclear CTAs, dead-end pages, confusing registration. Preserve existing analytics if present (none found — no analytics installed; do not install new tracking).

Keep all existing routes functional: `/`, `/platform`, `/about`, `/affiliate`, `/app`, `/login`, `/blog/:slug`, `/privacy`, `/terms`, `/treasury`, `/alpha-vault`, `/admin`.

---

## STEP 10 — Responsiveness testing

Breakpoints: 360, 375, 390, 414, 768, 1024, 1440+.
- Responsive hero, readable typography, no horizontal scroll
- Responsive market cards
- Mobile-friendly CTAs, 44–48px touch targets
- Accessible mobile nav
- Proper image scaling, no clipped content
- Footer stacking

Verify via `npm run dev` + manual viewport checks (no automated visual-testing tool in repo).

---

## STEP 11 — Build, lint, tests

- `npx tsc -b` (TypeScript real check — `tsc --noEmit` does NOT work due to project references)
- `npm run lint` (oxlint)
- `npm test` (vitest unit + UI)
- `npm run build` (tsc -b + vite build + prerender sitemap)

Note: `prebuild` runs `generate-sitemap.mjs` which reads `public/blog/*.md` — sitemap regenerated automatically.

---

## STEP 12 — Regression review

- `git diff` review of all changed files
- Confirm auth, payments, credits, affiliate, API integrations untouched
- Confirm all existing routes still render
- Confirm no `.env`/secrets introduced

---

## RISK / BLOCKERS

| Blocker | Impact | Mitigation |
|---------|--------|------------|
| No `.env` → Supabase disabled locally | Can't test real auth flow | Routes preserved; `/app` → AuthScreen when unauthenticated; no auth code changes |
| Twelve Data key absent | Forex live prices unavailable | Homepage market overview uses Binance (BTC/ETH/XAU live) + gold-api (XAG spot live); forex omitted or marked unavailable |
| `get_affiliate_stats()` RPC production-only | Affiliate stats may show 0 locally | UI preserved; no logic change |

---

**Definition of done:** All acceptance criteria in requirement 15 met; build/lint/tests green; no production deploy.
