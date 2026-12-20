# PHASE4_ACTIVATION_FRAMEWORK.md

BLACKVANT — Phase 4 Activation Framework
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Framework definition only (no production changes)

---

## 1. EXECUTIVE SUMMARY

The most important conversion in BLACKVANT is not registration — it is helping the user experience their first meaningful AI market analysis. This document defines the activation event, the activation funnel, metrics to track, and the product improvements needed to drive activation. No production systems were modified.

---

## 2. ACTIVATION EVENT DEFINITION

### Primary activation event

**`first_analysis_completed`** — A registered user successfully completes their first usable AI market analysis.

**Success criteria (all must be true):**
1. User is authenticated (Supabase session active)
2. User initiates an AI analysis request (DeepSeek chat via worker-groq)
3. Worker successfully deducts 1 credit via `deduct_ai_credit()` RPC (balance > 0)
4. Worker receives a successful response from DeepSeek (HTTP 200, streaming complete)
5. Client renders the AI response to the user
6. Credit balance is updated and displayed

**Explicitly NOT counted as activation:**
- Failed API requests (402 insufficient credits, 502 upstream error, 401 unauthorized)
- Empty or error responses from DeepSeek
- Credit deduction without successful AI response
- Client-side errors before request reaches worker

### Secondary activation events

| Event | Definition | Rationale |
|-------|-----------|-----------|
| `first_analysis_started` | User submits first AI analysis request | Measures intent before outcome |
| `first_analysis_failed` | First AI analysis request returns error | Measures friction points |
| `watchlist_saved` | User saves first market to watchlist | Measures product engagement beyond AI |
| `market_alert_configured` | User configures first Radar AI alert | Measures proactive usage |
| `risk_analysis_completed` | User completes guided risk analysis | Measures risk tool adoption |
| `first_topup_completed` | User successfully purchases credits | Measures monetization conversion |

---

## 3. ACTIVATION FUNNEL

```
VISITOR
   │
   ▼
EXPLORE BLACKVANT (homepage / research)
   │
   ▼
CREATE ACCOUNT (/login → Supabase Auth)
   │
   ▼
COMPLETE ONBOARDING (welcome, market interest, credit explanation)
   │
   ▼
SELECT MARKET INTEREST (BTC, ETH, Gold, Silver, Macro — supported assets only)
   │
   ▼
ACCESS INTELLIGENCE FEATURES (/app dashboard)
   │
   ▼
FIRST AI ANALYSIS STARTED (credit check, 1 credit required)
   │
   ├─ SUFFICIENT CREDITS ──► ANALYSIS COMPLETED ──► ACTIVATED USER
   │
   └─ INSUFFICIENT CREDITS ──► TOP-UP PROMPT ──► CREDIT PURCHASE ──► ANALYSIS COMPLETED
   │
   ▼
EXPERIENCE PRODUCT VALUE (readable AI analysis with confidence levels)
   │
   ▼
BECOME ACTIVE USER (repeat analysis, repeat top-up, return visits)
```

### Funnel drop-off points

| Stage | Potential drop-off | Current mitigation | Gap |
|-------|-------------------|-------------------|-----|
| Landing → Registration | Unclear value proposition | Homepage explains product | No welcome screen |
| Registration → Dashboard | Auth complexity | Supabase Auth (email/password) | Runs in disabled mode without `.env` |
| Dashboard → First AI analysis | No orientation | Dashboard accessible immediately | No guided first-use walkthrough |
| First AI analysis → Success | Insufficient credits | Worker returns 402 | No in-context top-up prompt; no estimated cost display |
| Success → Repeat | No retention hooks | Watchlist, Radar alerts available | No re-engagement mechanism |

---

## 4. ACTIVATION METRICS

| Metric | Definition | Formula | Currently measurable? |
|--------|-----------|---------|----------------------|
| Registration-to-activation rate | % of registered users who complete first successful AI analysis | `first_analysis_completed` / `signup_completed` | No (no events tracked) |
| Time to first analysis | Median time from registration to first successful analysis | `timestamp(first_analysis_completed) − timestamp(signup_completed)` | No |
| First analysis completion rate | % of first AI analysis requests that succeed | `first_analysis_completed` / `first_analysis_started` | Partially (worker returns errors but not logged) |
| Failed analysis rate | % of AI analysis requests that fail | `first_analysis_failed` / `first_analysis_started` | Partially (worker returns 402/502 but not logged client-side) |
| Credit consumption per analysis | Average credits consumed per successful analysis | Total `ai_chat` ledger deductions / `first_analysis_completed` count | Partially (ledger exists; no aggregation) |
| Activation-to-purchase rate | % of activated users who purchase credits | `first_topup_completed` / `first_analysis_completed` | No |
| Repeat analysis rate | % of activated users who complete ≥2 analyses | Users with ≥2 `ai_chat` deductions / activated users | No |

---

## 5. PRODUCT IMPROVEMENTS FOR ACTIVATION

### Priority 1 — Immediate (no DB changes)

1. **Estimated credit cost display before AI operation**
   - Show "This analysis costs 1 credit ($0.02)" before user submits
   - Show current balance and "Insufficient credits" warning if balance < 1
   - Source: `useCreditStore.coreNode` balance

2. **In-context top-up prompt on 402 error**
   - When worker returns `insufficient_credits`, show modal with top-up options
   - Direct link to `/treasury` with pre-filled amount
   - Do not block dashboard access; allow user to continue browsing

3. **Credit balance visibility in AI panel**
   - Always show current credit balance in `AIPanel`/`ChatPanel`
   - Update balance after each successful deduction (via `x-credit-balance` header from worker)

### Priority 2 — Onboarding flow (new UI, no DB changes)

1. **Welcome screen** — shown once after first login
   - What BLACKVANT does (AI market intelligence for crypto, gold, macro)
   - Which markets are supported (BTC, ETH, Gold XAU/USD, Silver XAG/USD)
   - What AI analysis can and cannot do (probabilistic, not guaranteed predictions)
   - How AI credits work (1 credit per AI message, $1 = 50 credits)
   - Risk disclaimer acknowledgement

2. **Market interest selection** — skippable
   - BTC, ETH, Gold, Silver, Global Macro (only supported assets)
   - Used to personalize dashboard defaults, not to restrict access

3. **Dashboard orientation** — skippable
   - Brief tour of chart, AI chat, radar alerts, news, treasury
   - No more than 3 steps

### Priority 3 — Analytics (event tracking)

1. **Instrument activation events** (see PHASE4_EVENT_TAXONOMY.md)
   - `signup_completed`, `onboarding_completed`, `market_interest_selected`
   - `first_analysis_started`, `first_analysis_completed`, `first_analysis_failed`
   - `credit_balance_insufficient`, `topup_started`, `payment_confirmed`, `credits_granted`

2. **Client-side error logging** — capture worker 402/502 responses as `first_analysis_failed`

---

## 6. ACTIVATION SUCCESS TARGETS (illustrative only)

These are planning targets, not measured results. Actual baselines must be established after event tracking is implemented.

| Metric | Target | Basis |
|--------|--------|-------|
| Registration-to-activation | >30% | Industry benchmark for AI tools |
| Time to first analysis | <5 minutes | Guided onboarding reduces friction |
| First analysis completion rate | >80% | Sufficient credits + clear cost display |
| Failed analysis rate | <5% | Most failures should be insufficient credits (user-actionable) |

**These targets are not guaranteed outcomes and must not be presented as forecasts.**

---

## 7. IMPLEMENTATION REQUIREMENTS

| Requirement | Dependencies | DB changes? |
|-------------|-------------|-------------|
| Event tracking instrumentation | Analytics endpoint or local storage + periodic sync | No |
| Estimated credit cost display | `useCreditStore` balance | No |
| In-context top-up prompt on 402 | Worker error response handling | No |
| Welcome screen + onboarding | New React components, Zustand onboarding store | No |
| Market interest selection | User preference storage (localStorage or profiles) | Optional (localStorage sufficient) |
| Credit balance real-time update | `x-credit-balance` header from worker | No |
| Activation funnel dashboard | Aggregated event data | No (requires event pipeline first) |

---

## 8. PRESERVATION CHECKLIST

| Rule | Status |
|------|--------|
| Preserve existing credit balances | Verified — no changes to `deduct_ai_credit()` or `treasury` |
| Preserve existing payment logic | Verified — no changes to Dodo/NOWPayments |
| Preserve existing affiliate logic | Verified — no changes to `apply_affiliate_rewards()` |
| Preserve existing auth | Verified — no changes to Supabase Auth |
| No fabricated functionality | Verified — all activation events map to real product capabilities |
| No keys exposed | Verified — no new secrets introduced |

---

**End of document.** No source files were modified.
