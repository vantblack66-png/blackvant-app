# PHASE4_PRODUCT_GROWTH_AUDIT.md

BLACKVANT — Phase 4 Product Growth Audit
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Non-destructive audit (no source modified)

---

## 1. EXECUTIVE SUMMARY

This audit examines the end-to-end user growth journey: acquisition → onboarding → activation → monetization → retention → referral. It documents what exists, what is missing, and where the product loses users. No production systems were modified.

---

## 2. ACQUISITION JOURNEY AUDIT

### Current acquisition channels

| Channel | Status | Evidence | Notes |
|---------|--------|----------|-------|
| Google organic search | Partially implemented | Prerendered static HTML for `/`, `/about`, `/affiliate`, `/privacy`, `/terms`, blog articles | `/research` not prerendered; new Phase 3 pages not yet routed |
| AI search referrals | Partially implemented | `robots.txt` allows GPTBot, OAI-SearchBot, ClaudeBot, PerplexityBot; `llms.txt` created in Phase 3 but not yet linked | No GEO-specific optimization beyond robots.txt |
| Direct website visits | Operational | `index.html` root fallback, prerendered homepage | Static `index.html` metadata mismatches runtime HomePage (describes "The Daily Signal" not product) |
| Research articles (The Daily Signal) | Operational | 7 blog articles, prerendered per slug | `/blog → /research` is client-side redirect only (no server-side 301) |
| Financial education content | Operational | 5 educational articles with risk disclaimers | No education hub page; articles not interlinked to product features |
| Social media | Not implemented | No social sharing, no OG image per article (single default) | Single `og-image.png` used for all pages |
| Product partnerships | Not implemented | No partnership pages or integrations | D |
| Affiliate referrals | Operational | Referral codes, `?ref=CODE` tracking, 4-tier rewards | No affiliate dashboard, no referral performance tracking UI |
| Institutional enquiries | Not implemented | No contact page, no institutional onboarding | D |

### Attribution tracking

| Requirement | Status | Notes |
|-------------|--------|-------|
| First landing page tracked | Not implemented | No event tracking |
| Referral source captured | Partially implemented | `?ref=CODE` captured in `localStorage` at signup only; not persisted as first-touch attribution |
| Campaign parameters (UTM) | Not implemented | No UTM capture |
| First visit timestamp | Not implemented | No analytics |
| Registration completion | Not measurable | No signup events |
| First AI analysis | Not measurable | No AI request events |
| First credit purchase | Not measurable | No top-up events |

### Acquisition gaps

1. **No server-side 301 redirect** from `/blog` to `/research` — link equity not efficiently passed.
2. **`/research` not prerendered** — editorial hub is SPA-only; crawlers see minimal content.
3. **No UTM/campaign attribution** — cannot measure which acquisition channel drives registrations.
4. **No `/knowledge`, `/editorial-policy`, `/methodology` pages routed** — GEO and trust pages created in Phase 3 but not accessible.
5. **No market hub pages** — `/markets/crypto`, `/markets/gold` not implemented; product has no category landing pages for SEO.

---

## 3. ONBOARDING JOURNEY AUDIT

### Current onboarding state

| Step | Status | Evidence | Notes |
|------|--------|----------|-------|
| Visitor lands on homepage | Operational | `/` = HomePage (product-first, Phase 2) | Product CTAs to `/app` |
| Explore BLACKVANT | Operational | Homepage has market intelligence overview, research links | No guided tour |
| Create account | Operational | `/login` → AuthScreen (Supabase) | Runs in disabled mode without `.env` |
| Complete onboarding | Not implemented | No onboarding flow exists | Users go straight to dashboard |
| Select market interest | Not implemented | No preference capture | Dashboard shows all markets |
| Access intelligence features | Operational | `/app` dashboard with chart, AI chat, radar, news | No orientation |
| Complete first AI analysis | Operational | AI chat via DeepSeek worker, 1 credit/message | No walkthrough; users may not know credits are required |
| Experience product value | Partially implemented | AI analysis returns results if credits available | No "first success" moment designed |
| Become active user | Not measurable | No activation events tracked | No definition of "active" |

### Onboarding gaps

1. **No welcome screen** — new users land directly on dashboard with no orientation.
2. **No market interest selection** — users cannot signal which assets they trade (BTC, ETH, Gold, Silver, Macro).
3. **No first AI analysis walkthrough** — users may run out of credits without understanding value.
4. **No credit wallet explanation** — users don't know how credits work until they hit `insufficient_credits` (402).
5. **No risk/data limitations acknowledgement in onboarding** — disclaimers exist on pages but not as an onboarding step.
6. **No skip option / no block** — N/A (no onboarding exists to skip or block).

---

## 4. ACTIVATION FRAMEWORK AUDIT

### Proposed activation event

**Primary:** A registered user successfully completes their first usable AI market analysis (DeepSeek response received, credit deducted, no error).

**Secondary activation events:**
- Viewing an actual market intelligence report (blog post read)
- Configuring a supported market alert (Radar AI)
- Saving a watchlist item
- Completing a guided risk analysis

### Current activation measurability

| Metric | Status | Notes |
|--------|--------|-------|
| Registration-to-activation conversion | Not measurable | No signup or AI request events |
| Time to first analysis | Not measurable | No timestamp capture |
| First analysis completion rate | Not measurable | No success/failure events |
| Failed analysis rate | Partially measurable | Worker returns `insufficient_credits` (402) but not logged client-side |
| Credit consumption per analysis | Partially measurable | Ledger records `ai_chat` deductions; no per-analysis attribution |
| Users who return after first analysis | Not measurable | No return visit tracking |

---

## 5. MONETIZATION JOURNEY AUDIT

### Current credit purchase flow

1. User accesses AI analysis → credit balance checked by worker (`deduct_ai_credit`)
2. If insufficient → worker returns 402 `insufficient_credits` with `x-credit-balance: 0`
3. Client shows error; no top-up options presented automatically
4. User must navigate to `/treasury` manually to top up
5. Top-up via Dodo (card) or NOWPayments (crypto), minimum $2.00
6. Webhook credits VANT Reserve; user must then transfer to Core Node ($5 min) or Alpha Vault ($10 min)

### Monetization gaps

| Gap | Severity | Notes |
|-----|----------|-------|
| No in-context top-up prompt when credits insufficient | High | User must leave analysis flow to `/treasury` |
| No estimated credit cost displayed before AI operation | High | Users don't know cost until after deduction |
| No credit package options UI | Medium | Custom amount only; no predefined packages |
| No duplicate payment prevention UI | Medium | Idempotency is server-side only; client has no retry guard |
| No payment confirmation UI | Medium | User redirected to external checkout; no return state |
| No transaction history in wallet UI | Medium | Ledger exists but no transaction history view |
| No refund request path | Low | No refund/chargeback handler implemented |

---

## 6. RETENTION JOURNEY AUDIT

### Current retention features

| Feature | Status | Evidence |
|-------|--------|----------|
| Daily market briefings | Operational | 7 blog articles, daily publishing cadence |
| Saved watchlist | Operational | `Sidebar.tsx`, `WatchlistItem` |
| Market alerts (Radar AI) | Operational | `RadarPanel.tsx`, pattern scanning (RSI/MACD/breakout/volume) |
| Analysis history | Partially implemented | Ledger stores `ai_chat` type; no UI history view |
| Weekly market summaries | Not implemented | No automated weekly digest |
| Market condition alerts | Not implemented | No push/email alerts for price movements |
| Notification preferences | Not implemented | No settings |
| Re-engagement emails | Not implemented | No email infrastructure |

### Retention gaps

1. **No Day 1/7/30 retention tracking** — cannot measure if users return.
2. **No repeat analysis tracking** — cannot measure if users run multiple AI analyses.
3. **No repeat purchase tracking** — cannot measure if users top up again.
4. **No re-engagement mechanism** — no email, no push, no in-app notifications.
5. **No saved analysis history UI** — users cannot revisit previous AI analysis results.

---

## 7. AFFILIATE JOURNEY AUDIT

### Current affiliate flow

1. User gets unique 8-char `referral_code` (auto-generated on signup via DB trigger)
2. User shares `https://blackvant.space/?ref=CODE`
3. Referred user clicks link; code stored in `localStorage`
4. Referred user signs up; code sent as `referral_code` metadata to Supabase Auth
5. DB trigger (`handle_new_user`) records `referred_by`, gives 50 credit welcome bonus
6. When referred user tops up, `apply_affiliate_rewards()` walks 4 tiers:
   - L1 Direct: +90 credits (always)
   - L2 Squad: +10 credits (if ≥3 active L1 top-ups)
   - L3 Legion: +5 credits (if ≥10 L1 + ≥5 L2)
   - L4 Empire: +2 credits (if upline is Founding Affiliate)
   - Cash: $5 to settlement_vault if top-up ≥ $50 (L1 only)
7. Rewards idempotent per `(payment_id, kind)`

### Affiliate gaps

| Gap | Severity | Notes |
|-----|----------|-------|
| No affiliate dashboard | High | Users cannot see referrals, conversions, or earnings |
| No referral performance tracking UI | High | No stats modal with real data (`get_affiliate_stats()` production only) |
| No commission withdrawal UI | Medium | Cash commission accumulates in `settlement_vault`; no withdrawal flow documented |
| No affiliate marketing materials | Medium | No banners, links, or share assets |
| No compliance review | Medium | Multi-tier commission, disclosures, tax treatment not documented |
| Self-referral prevention | Partially implemented | No explicit self-referral check; DB trigger prevents self-referral via same email (Supabase unique constraint) |

---

## 8. GROWTH METRICS SUMMARY

| Metric | Currently measurable? | Data source |
|--------|----------------------|-------------|
| Total registered users | No | No signup events; `profiles` table exists but not queried for count |
| New registrations (period) | No | No created_at aggregation |
| Activated users | No | No activation event defined or tracked |
| Active users (DAU/WAU/MAU) | No | No session or activity events |
| Returning users | No | No return visit tracking |
| AI analysis requests | Partially | Ledger `ai_chat` type exists; no AI request success/failure events |
| Credits consumed | Partially | Ledger `ai_chat` deductions; no per-user aggregation |
| Top-up revenue | Partially | `dodo_payments`, `payment_intents` tables; no aggregation view |
| Paying users | No | No user-level payment aggregation |
| Repeat purchases | No | No repeat top-up tracking |
| Affiliate referrals | Partially | `affiliate_reward_events` table; no dashboard |
| Day 1/7/30 retention | No | No cohort tracking |

---

## 9. RECOMMENDED GROWTH ARCHITECTURE (pre-implementation)

### Acquisition
- Add UTM/campaign parameter capture on landing pages
- Prerender `/research`, `/knowledge`, `/editorial-policy`, `/methodology/*`, `/markets/*`
- Add server-side 301 redirect `/blog → /research`
- Add per-article OG images and social sharing

### Onboarding
- Welcome screen with product value proposition
- Market interest selection (BTC, ETH, Gold, Silver, Macro — only supported assets)
- Dashboard orientation with credit wallet explanation
- First AI analysis walkthrough
- Risk/data limitations acknowledgement (skippable)

### Activation
- Define activation: first successful AI analysis (credit deducted, response received)
- Track: registration→activation, time-to-first-analysis, completion rate
- In-context top-up prompt when credits insufficient (402)
- Estimated credit cost display before AI operation

### Monetization
- Credit package UI with predefined amounts ($2, $5, $10, $25, $50, $100)
- Transaction history in wallet UI
- Payment confirmation state after return from checkout
- No duplicate credit grants (server-side idempotency already exists)

### Retention
- Saved analysis history UI
- Day 1/7/30 retention tracking
- Repeat purchase tracking
- Notification preferences (email/web)

### Affiliate
- Affiliate dashboard (referrals, conversions, commissions, pending/paid)
- Withdrawal flow for settlement_vault cash
- Compliance review for multi-tier commissions

---

**End of audit.** No source files were modified during this audit.
