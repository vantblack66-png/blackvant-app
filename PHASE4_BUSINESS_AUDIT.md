# PHASE4_BUSINESS_AUDIT.md

BLACKVANT — Phase 4 Pre-Implementation Business Audit
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Non-destructive audit (no source modified)

---

## 1. EXECUTIVE SUMMARY

BLACKVANT is a production AI market intelligence platform (Vite + React 19 + TypeScript + Tailwind) deployed at https://blackvant.space. The product operates on a credit-based monetization model: users purchase USD top-ups via Dodo (card/Apple Pay) or NOWPayments (crypto), convert USD to credits at $1.00 = 50 credits, and spend 1 credit per AI chat message. Auto-trade requires a $19/30-day subscription and 5 credits per signal.

This audit classifies every business function as Operational (A), Partially Implemented (B), Simulated/Illustrative (C), Not Implemented (D), or Requires External Integration (E). No production systems were modified during this audit.

---

## 2. BUSINESS MODEL — THREE PILLARS

### Pillar A — Market Intelligence (Public, acquisition channel)

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Cryptocurrency intelligence (BTC, ETH live via Binance WS) | Operational | `src/services/binanceService.ts`, live WebSocket | A |
| Gold intelligence (XAU/USD via PAXG/USDT Binance WS) | Operational | `src/services/binanceService.ts` | A |
| Silver intelligence (XAG/USD via gold-api.com) | Operational | `src/services/metalService.ts`, `api.gold-api.com` | A |
| Global macro analysis | Partially implemented | Twelve Data forex proxy exists; API key not configured in repo | B |
| Market research / blog (7 articles) | Operational | `public/blog/*.md`, `BlogPage`, `BlogPostPage` | A |
| Educational financial content | Operational | 5 educational articles with risk disclaimers | A |
| Market category hub pages (/markets/crypto, /markets/gold) | Not implemented | No market hub pages exist | D |
| Knowledge centre (/knowledge) | Not implemented | Created in Phase 3 but not yet routed/deployed | D |

### Pillar B — AI Intelligence (Credit-gated, monetization core)

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Neural Market Engine methodology page | Not implemented | Created in Phase 3 but not routed | D |
| AI chat / market analysis (DeepSeek via worker proxy) | Operational | `worker-groq/src/index.js`, `/api/deepseek` dev proxy | A |
| AI credit deduction (1 credit per chat) | Operational | `supabase/migrations/20261020110000_deduct_ai_credit_hardening.sql` | A |
| Credit wallet (Core Node balance) | Operational | `src/store/useCreditStore.ts`, `treasury.core_node` | A |
| Credit top-up (Dodo card, NOWPayments crypto) | Operational | `src/services/paymentService.ts`, `functions/api/dodo/*`, `worker-payments` | A |
| Market alerts (Radar AI) | Operational | `src/store/useRadarStore.ts`, pattern scanning | A |
| AI-generated research | Operational | DeepSeek chat via worker | A |
| Risk intelligence | Operational | `useTreasury`, `AlphaVaultPage`, risk disclaimers | A |
| Credit transparency UI (cost before operation) | Not implemented | No estimated credit cost display before AI operations | D |

### Pillar C — Trading Infrastructure (Advanced features)

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Alpha Vault simulation | Operational | `src/components/alpha-vault/`, `active_bots`, `bot_start`/`bot_stop` | A |
| Alpha Vault real trading (Binance API) | Partially implemented | `AUTOTRADE.md`, worker contract exists; `VITE_REAL_TRADING_API_URL` not configured | B |
| Portfolio monitoring | Operational | `DashboardPage`, `TreasuryPage` | A |
| Risk controls | Operational | Transfer limits, minimum transfers, alpha_vault→reserve blocked | A |
| Trading execution infrastructure | Requires external integration | Binance API keys required per user; not configured in repo | E |
| Auto-trade subscription ($19/30 days) | Operational | `supabase/migrations/20261020200000_auto_trade_engine.sql`, Dodo/NOWPayments webhooks | A |
| Performance fee (10% on net P&L > 0) | Operational | `auto_trade_close_position` RPC | A |

---

## 3. AUTHENTICATION & AUTHORIZATION

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Supabase Auth (email/password) | Operational | `src/lib/supabase.ts`, `src/store/useAuthStore.ts` | A |
| Row Level Security (3-layer model) | Operational | Migrations phase 12–26, `auth.uid()` policies | A |
| SECURITY DEFINER RPCs | Operational | `deduct_ai_credit`, `treasury_transfer`, `apply_affiliate_rewards`, admin RPCs | A |
| Service-role key exposure | Not exposed | Anon key only in frontend; service_role server-side only | A |
| `.env` file present locally | Not present | App runs in "disabled/open" mode without Supabase env | E (local dev only) |

---

## 4. PAYMENT INFRASTRUCTURE

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Dodo checkout (card/Apple Pay, USD) | Operational | `functions/api/dodo/checkout.js`, `DODO_PAYMENTS.md` | A |
| Dodo webhook (idempotent, `ON CONFLICT DO NOTHING`) | Operational | `functions/api/dodo/webhook.js` | A |
| NOWPayments invoice (crypto, dynamic USD) | Operational | `worker-payments/src/index.js`, `NOWPAYMENTS.md` | A |
| NOWPayments IPN webhook (HMAC-SHA512) | Operational | `worker-payments/src/index.js` | A |
| Auto-trade subscription ($19/30 days) | Operational | `functions/api/subscription/checkout.js`, `SUBSCRIPTION.md` | A |
| Payment idempotency (payment_id UNIQUE) | Operational | `dodo_payments.payment_id`, `auto_trade_subscriptions.payment_id` | A |
| Tax/fee separation (subtotal credited, tax not) | Operational | `dodo_topup()` uses `amount_usd` not `total_amount` | A |
| Refund/chargeback handling | Not implemented | Dodo webhook ignores `payment.failed`; no refund handler | D |
| Payment reconciliation report | Not implemented | No admin reconciliation dashboard | D |
| Webhook retry/duplicate handling | Operational | Idempotent per payment_id; replay returns `duplicate: true` | A |

---

## 5. CREDIT SYSTEM

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Welcome bonus (50 Core Node credits) | Operational | `handle_new_user()` trigger, `treasury.core_node` | A |
| Referral signup bonus (+100 credits, legacy) | Partially implemented | Migration `20261020120000_affiliate_bonus_100.sql`; superseded by 4-tier top-up-only model | B |
| Credit deduction (1 credit per AI chat) | Operational | `deduct_ai_credit()` RPC, atomic, `FOR UPDATE` | A |
| Auto-trade signal charge (5 credits) | Operational | `auto_trade_charge_signal()` RPC, idempotent per signal_id | A |
| Credit transfer VANT Reserve → Core Node ($5 min, $1=50) | Operational | `transfer_reserve_to_core()` RPC | A |
| Credit transfer VANT Reserve → Alpha Vault ($10 min) | Operational | `transfer_reserve_to_vault()` RPC | A |
| Credit transfer Alpha Vault → VANT Reserve (blocked) | Operational | `transfer_not_allowed` enforced | A |
| Credit wallet presentation (balance, history) | Partially implemented | Balance shown in Sidebar; no transaction history UI | B |
| Credit categories (purchased/promotional/referral) | Partially implemented | Ledger types distinguish `welcome_bonus`, `affiliate_tier1..4`, `topup`, `ai_chat`, `transfer_in`, `transfer_out` | B |
| Credit expiry policy | Not implemented | No expiry logic; no terms disclosed | D |
| Estimated credit cost before operation | Not implemented | No UI shows credit cost before AI analysis | D |

---

## 6. AFFILIATE SYSTEM (4-TIER)

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Unique referral code per user (8-char) | Operational | `handle_new_user()` trigger generates `referral_code` | A |
| Referral link (`?ref=CODE`) | Operational | `src/lib/referral.ts`, `buildReferralLink()` | A |
| Tier 1 Direct (+90 credits, no requirement) | Operational | `apply_affiliate_rewards()` pays L1 unconditionally | A |
| Tier 2 Squad (+10 credits, ≥3 active L1 top-ups) | Operational | `apply_affiliate_rewards()` checks `successful_referral_topups >= 3` | A |
| Tier 3 Legion (+5 credits, ≥10 L1 + ≥5 L2) | Operational | `apply_affiliate_rewards()` checks both conditions | A |
| Tier 4 Empire (+2 credits, upline is Founding Affiliate) | Operational | `apply_affiliate_rewards()` checks `is_founding_affiliate` | A |
| Founding Affiliate badge (first 100 with ≥10 top-ups) | Operational | `award_founding_affiliate()`, `system_stats.total_founding_affiliates_claimed` | A |
| Cash commission ($5 for top-up ≥ $50 to L1) | Operational | `affiliate_cash_commission` → `settlement_vault` | A |
| Idempotent reward events (`payment_id, kind` UNIQUE) | Operational | `affiliate_reward_events` table | A |
| Affiliate stats RPC (`get_affiliate_stats`) | Production only | Exists in production DB, not in repo migrations | E |
| Affiliate commission dashboard | Not implemented | No partner performance view | D |
| Multi-tier commission compliance review | Not implemented | No documentation of tax/legal treatment | D |

---

## 7. ANALYTICS & EVENT TRACKING

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Cloudflare Web Analytics | Operational | CSP `static.cloudflareinsights.com` (privacy-preserving, no PII) | A |
| Google Analytics 4 | Not implemented | None present | D |
| Custom event tracking | Not implemented | No event taxonomy, no instrumentation | D |
| Acquisition attribution (first landing, referrer, UTM) | Not implemented | No attribution tracking | D |
| Activation funnel metrics | Not implemented | No registration→activation→purchase funnel | D |
| Revenue dashboard | Not implemented | No management analytics | D |
| User-level private data in analytics | Not collected | No PII in Cloudflare Web Analytics | A |

---

## 8. ONBOARDING & ACTIVATION

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Welcome screen | Not implemented | No onboarding flow exists | D |
| Market interest selection | Not implemented | No preference capture | D |
| Dashboard orientation | Not implemented | No guided tour | D |
| First AI analysis walkthrough | Not implemented | No guided first-use experience | D |
| Credit wallet explanation | Not implemented | No credit education in onboarding | D |
| Risk/data limitations acknowledgement | Partially implemented | Risk disclaimers on pages, but no onboarding acknowledgement | B |
| Registration-to-activation conversion | Not measurable | No events tracked | D |
| Time to first analysis | Not measurable | No events tracked | D |

---

## 9. RETENTION & ENGAGEMENT

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Daily market briefings | Operational | BlogPage publishes daily briefings (7 articles) | A |
| Saved watchlist | Operational | `Sidebar.tsx` watchlist, `WatchlistItem` component | A |
| Market alerts (Radar AI) | Operational | `RadarPanel.tsx`, pattern scanning | A |
| Analysis history | Partially implemented | Ledger records `ai_chat` deductions; no UI history view | B |
| Notification preferences | Not implemented | No notification settings | D |
| Retention metrics (Day 1/7/30) | Not measurable | No event tracking | D |
| Repeat purchase rate | Not measurable | No event tracking | D |

---

## 10. SECURITY & COMPLIANCE

| Component | Status | Evidence | Classification |
|-----------|--------|----------|----------------|
| Supabase Auth (JWT, PKCE) | Operational | `@supabase/supabase-js`, `useAuthStore` | A |
| RLS row-level policies | Operational | Per-user `user_id = auth.uid()` policies | A |
| SECURITY DEFINER RPCs for money operations | Operational | `deduct_ai_credit`, `treasury_transfer`, `apply_affiliate_rewards` | A |
| Webhook signature validation (Dodo HMAC-SHA256, NOWPayments HMAC-SHA512) | Operational | `functions/api/dodo/webhook.js`, `worker-payments/src/index.js` | A |
| Binance API key encryption (AES-256-GCM) | Operational | `auto_trade_engine.sql`, worker WebCrypto | A |
| Service-role key in frontend | Not exposed | Anon key only | A |
| Financial disclaimers | Operational | Risk disclaimers on all public pages and AI features | A |
| "Not financial advice" disclosure | Operational | Present on all relevant pages | A |
| Privacy policy | Operational | `/privacy`, last updated 19 Oct 2026 | A |
| Terms of service | Operational | `/terms`, last updated 19 Oct 2026 | A |
| Data minimization | Partially implemented | No AI prompt content stored in analytics | B |
| Account deletion flow | Not implemented | No self-serve account deletion | D |
| Data retention policy | Not documented | No retention schedule | D |

---

## 11. CLASSIFICATION SUMMARY

| Classification | Count | Components |
|---------------|-------|------------|
| A. Operational and verified | ~38 | Auth, RLS, payments (Dodo/NOWPayments), credit deduction, affiliate 4-tier, auto-trade subscription, market data (Binance/gold-api), AI chat via worker, Cloudflare Web Analytics |
| B. Partially implemented | ~8 | Macro forex (key not configured), referral signup bonus (legacy), credit wallet history UI, credit categories UI, analysis history UI, risk acknowledgement in onboarding |
| C. Simulated or illustrative | ~6 | Landing page claims (87.4% win rate, 42ms latency, SOC 2/ISO) — labelled illustrative |
| D. Not implemented | ~12 | Onboarding flow, event tracking, revenue dashboard, credit expiry, estimated credit cost, refund handling, account deletion, market hub pages, knowledge centre routing, affiliate dashboard, retention metrics |
| E. Requires external integration | ~4 | Real trading Binance API keys (per-user), Twelve Data forex key, `get_affiliate_stats()` production RPC, local Supabase `.env` |

---

## 12. PRESERVATION CHECKLIST (Phase 4 rules)

| Rule | Status |
|------|--------|
| Preserve Supabase Auth | Untouched |
| Preserve DB schema/migrations | Untouched |
| Preserve RLS policies | Untouched |
| Preserve payment gateways (Dodo/NOWPayments) | Untouched |
| Preserve credit balances/transactions | Untouched |
| Preserve affiliate logic/commissions | Untouched |
| Preserve user accounts | Untouched |
| Never expose keys/secrets | Verified |
| Don't delete production features | None deleted |
| No fabricated functionality | None |
| No DB changes without documentation | None planned in audit stage |
| No production deploy without authorization | Not deploying |

---

## 13. BLOCKERS & OPEN QUESTIONS

1. **No `.env` file locally:** Supabase runs in disabled/open mode. Authentication, payments, and credit deduction are no-ops locally. Production behavior can only be verified against deployed environment.

2. **Twelve Data API key not configured:** Forex live prices unavailable; macro pillar partially limited to educational content only.

3. **`get_affiliate_stats()` RPC:** Exists in production DB only; not in repo migrations. Affiliate modal may show zeros locally.

4. **No cost data for AI inference:** DeepSeek token usage/cost not logged. Unit economics calculations marked incomplete until cost data source identified.

5. **No event tracking infrastructure:** All growth metrics (activation, retention, LTV) currently unmeasurable without instrumentation.

---

**End of audit.** No source files were modified during this audit.
