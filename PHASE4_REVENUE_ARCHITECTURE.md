# PHASE4_REVENUE_ARCHITECTURE.md

BLACKVANT — Phase 4 Revenue Architecture
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Non-destructive audit (no source modified)

---

## 1. EXECUTIVE SUMMARY

This document defines the BLACKVANT revenue architecture: how revenue is generated, recorded, and measured. It audits the existing credit and payment systems, defines revenue calculations, and identifies gaps. No production systems were modified and no prices were changed.

---

## 2. REVENUE STREAMS

### Stream 1 — AI Credit Top-Ups (primary)

**Mechanism:**
1. User purchases USD top-up via Dodo (card/Apple Pay) or NOWPayments (crypto)
2. Minimum $2.00; no maximum business limit; technical limit is safe integer cents (~$90 trillion)
3. Amount credited to VANT Reserve (USD wallet) = subtotal before tax/fee
4. User transfers VANT Reserve → Core Node at $1.00 = 50 credits (minimum $5.00 / 250 credits)
5. User spends 1 Core Node credit per AI chat message
6. User transfers VANT Reserve → Alpha Vault at $1.00 = 50 credits (minimum $10.00 / 500 credits)
7. User spends 5 Alpha Vault credits per auto-trade signal

**Revenue recognition:**
- Gross revenue = total successfully settled customer payments (USD received in VANT Reserve)
- Tax and payment processing fees are recorded but NOT credited to VANT Reserve
- Example: Dodo `total_amount=$2.50`, `tax=$0.50`, `amount_usd=$2.00` → VANT Reserve +$2.00; gross revenue $2.00

**Current state:** Operational. `dodo_topup()` and `credit_topup()` RPCs are idempotent per payment_id.

### Stream 2 — Auto-Trade Subscription ($19 / 30 days)

**Mechanism:**
1. User purchases subscription via Dodo recurring or NOWPayments one-time invoice
2. Webhook confirms payment → `activate_auto_trade_subscription()` sets `has_auto_trade_access = true`, `subscription_expires_at = now() + 30 days`
3. Subscription grants access to real trading; no credits granted
4. Each signal costs 5 Alpha Vault credits (separate purchase)

**Revenue recognition:**
- Gross revenue = $19 per successfully settled subscription
- Idempotent per payment_id; renewal extends expiry
- No affiliate commission on subscriptions (confirmed in `apply_affiliate_rewards` — subscription webhooks do not trigger tier rewards)

**Current state:** Operational. `SUBSCRIPTION.md` documents the contract.

### Stream 3 — Performance Fees (platform revenue)

**Mechanism:**
- 10% performance fee on net positive P&L per closed auto-trade position
- Fee only charged when `net_pnl > 0` and fee data is complete
- Fee accrues to `platform_settlement_vault` (separate from user `settlement_vault`)
- Recorded in `platform_ledger` with `entry_type = 'performance_fee'`

**Revenue recognition:**
- Revenue = performance fee USD collected
- Only on profitable trades with complete fee data

**Current state:** Operational. `auto_trade_close_position` RPC implements the 10% fee.

---

## 3. CREDIT ECONOMICS

### Credit conversion rate

| Conversion | Rate | Minimum |
|------------|------|---------|
| USD → Core Node credits | $1.00 = 50 credits | $5.00 (250 credits) |
| USD → Alpha Vault credits | $1.00 = 50 credits | $10.00 (500 credits) |
| Alpha Vault credits → USD | 50 credits = $1.00 | Blocked (alpha_vault → vant_reserve = `transfer_not_allowed`) |

### Credit consumption

| Operation | Credits | Cost equivalent |
|-----------|---------|-----------------|
| AI chat message | 1 credit | $0.02 |
| Auto-trade signal | 5 credits | $0.10 |
| Welcome bonus | +50 credits | $1.00 value |
| Referral Tier 1 bonus | +90 credits | $1.80 value |
| Referral Tier 2 bonus | +10 credits | $0.20 value |
| Referral Tier 3 bonus | +5 credits | $0.10 value |
| Referral Tier 4 bonus | +2 credits | $0.04 value |

### Credit wallet architecture

| Wallet | Unit | Purpose | Source |
|--------|------|---------|--------|
| VANT Reserve | USD (2 decimal) | Cash wallet for top-ups | Dodo/NOWPayments webhooks |
| Core Node | Credits (integer) | AI analysis credits | Transfer from VANT Reserve, welcome bonus, affiliate rewards |
| Alpha Vault | Credits (integer) | Auto-trade signal fees | Transfer from VANT Reserve |
| Settlement Vault | USD (2 decimal) | Affiliate cash commissions | `affiliate_cash_commission` ($5 per $50+ top-up) |

### Credit categories (from ledger `type` field)

| Type | Meaning | Source |
|------|---------|--------|
| `welcome_bonus` | +50 credits on signup | `handle_new_user()` trigger |
| `topup` | VANT Reserve top-up (NOWPayments) | `credit_topup()` RPC |
| `topup_dodo_usd` | VANT Reserve top-up (Dodo) | `dodo_topup()` RPC |
| `transfer_in` | Credits received from transfer | `treasury_transfer()` RPC |
| `transfer_out` | Credits sent via transfer | `treasury_transfer()` RPC |
| `ai_chat` | -1 credit per AI message | `deduct_ai_credit()` RPC |
| `adjustment` | Manual admin credit | `admin_add_credits()` RPC / `treasury_admin_credit()` |
| `affiliate_tier1..4` | Affiliate credit rewards | `apply_affiliate_rewards()` RPC |
| `affiliate_cash_commission` | +$5 USD to settlement_vault | `apply_affiliate_rewards()` RPC |

---

## 4. REVENUE CALCULATION DEFINITIONS

### Gross Revenue

```
Gross Revenue = Total Successfully Settled Customer Payments (USD)
```

Sources:
- `dodo_payments.amount_usd` where status = 'succeeded' (deduplicated by payment_id)
- `payment_intents.amount_usd` where status = 'paid' (NOWPayments, deduplicated by order_id)
- `auto_trade_subscriptions.amount_usd` where payment processed (deduplicated by payment_id)

Excludes: tax, payment processing fees, affiliate commissions, refunds.

### Net Revenue

```
Net Revenue = Gross Revenue - Refunds - Relevant Transaction Adjustments
```

Currently: No refund/chargeback handler implemented. Net Revenue = Gross Revenue until refunds are implemented.

### Contribution Margin

```
Contribution = Net Revenue - Variable Product Costs - Applicable Affiliate Commissions
```

Variable product costs include:
- AI inference cost (DeepSeek tokens per request)
- Market data API costs (Twelve Data forex, if configured)
- Payment processing fees (Dodo/NOWPayments)
- Affiliate credit rewards (opportunity cost of credits given)
- Affiliate cash commissions ($5 per $50+ top-up to L1)

### Gross Margin Percentage

```
Gross Margin % = (Gross Revenue - Cost of Goods Sold) / Gross Revenue × 100
```

### Unit Economics Formulas

| Metric | Formula |
|--------|---------|
| Revenue per paying user | Net Revenue / Number of paying users |
| Average credit consumption | Total credits consumed / Number of analyses |
| Cost per analysis | AI inference cost per request + market data cost allocation |
| Gross margin per analysis | Credit price equivalent ($0.02/credit) − Cost per analysis |
| Customer lifetime value | Not calculable — insufficient historical data |

---

## 5. PAYMENT LEDGER INTEGRITY

### Current safeguards (verified in code)

| Safeguard | Implementation | Location |
|-----------|---------------|----------|
| Idempotent credit grants | `ON CONFLICT (payment_id) DO NOTHING` | `dodo_topup()`, `credit_topup()` |
| Idempotent affiliate rewards | `ON CONFLICT (payment_id, kind) DO NOTHING` | `apply_affiliate_rewards()` |
| Idempotent auto-trade charges | `UNIQUE signal_id` | `auto_trade_charge_signal()` |
| Idempotent subscriptions | `UNIQUE payment_id` | `activate_auto_trade_subscription()` |
| Server-side authorization | `SECURITY DEFINER` RPCs; `auth.uid()` checks | All money RPCs |
| Row-level locking | `FOR UPDATE` on treasury rows | `deduct_ai_credit()`, `treasury_transfer()` |
| Insufficient balance rejection | `v_balance <= 0` → `insufficient_credits` | `deduct_ai_credit()` |
| No client-trusted values | Frontend never modifies balances directly | All mutations via RPC |
| Webhook signature validation | HMAC-SHA256 (Dodo), HMAC-SHA512 (NOWPayments) | Webhook handlers |
| Immutable transaction history | `ledger` table append-only; no UPDATE on ledger rows | Schema design |
| Audit trail for admin credits | `admin_audit_log` append-only, SHA-256 chained | `admin_add_credits()` |

### Ledger integrity gaps

| Gap | Severity | Notes |
|-----|----------|-------|
| No refund/chargeback handler | Medium | Dodo `payment.failed` ignored; no reversal logic |
| No payment reconciliation dashboard | Low | No admin view to reconcile webhook vs bank records |
| No duplicate payment prevention on client | Medium | Idempotency is server-side; client may show "processing" on retry |
| No pending payment state | Low | Ledger only has `completed` status; no pending/failed ledger rows |
| No credit expiry | N/A | No expiry policy exists (not implemented, not required) |

---

## 6. REVENUE MEASUREMENT FRAMEWORK

### Tables available for revenue queries

| Table | Purpose | Revenue relevance |
|-------|---------|-------------------|
| `public.dodo_payments` | Dodo top-up records | `amount_usd` = gross revenue from card/Apple Pay |
| `public.payment_intents` | NOWPayments intent records | `amount_usd` = gross revenue from crypto |
| `public.auto_trade_subscriptions` | Subscription records | `amount_usd` = $19 per subscription |
| `public.ledger` | All credit/USD movements | `type` = `topup`, `topup_dodo_usd`, `transfer_in`, `transfer_out`, `ai_chat`, `affiliate_*` |
| `public.treasury` | Current wallet balances | Point-in-time balances, not historical revenue |
| `public.platform_settlement_vault` | Platform fee accumulation | `balance_usd` = cumulative performance fees |
| `public.platform_ledger` | Platform fee entries | `entry_type = 'performance_fee'`, `amount_usd` |
| `public.affiliate_reward_events` | Affiliate credit/cash rewards | `kind`, `amount` for commission tracking |
| `public.admin_audit_log` | Admin credit adjustments | `action = 'credits.add'`, `amount` |

### Required queries (not yet implemented)

1. **Daily gross revenue:** Sum `dodo_payments.amount_usd` + `payment_intents.amount_usd` + `auto_trade_subscriptions.amount_usd` grouped by date
2. **Paying users:** Distinct `user_id` from successful payments grouped by period
3. **Average top-up:** `AVG(amount_usd)` per paying user per period
4. **Repeat purchase rate:** Users with ≥2 successful top-ups / total paying users
5. **Refund rate:** Not applicable (no refund handler)
6. **Performance fee revenue:** Sum `platform_ledger.amount_usd` where `entry_type = 'performance_fee'`

---

## 7. COST COMPONENTS (not yet quantified)

| Cost component | Status | Data source needed |
|----------------|--------|-------------------|
| AI inference (DeepSeek tokens) | Not tracked | DeepSeek API usage logs; worker does not log token counts |
| Market data API (Twelve Data forex) | Not configured | Twelve Data API key not present; 8 credits/min free plan |
| Payment processing fees (Dodo/NOWPayments) | Not tracked | Provider fee schedules; not recorded in DB |
| Cloud hosting (Vercel/Cloudflare Pages) | Not tracked | Platform billing |
| Supabase database | Not tracked | Supabase usage metrics |
| Affiliate credit rewards (opportunity cost) | Calculable | `affiliate_reward_events.amount` × $0.02/credit |
| Affiliate cash commissions ($5 per $50+) | Calculable | `affiliate_reward_events` where `kind = 'affiliate_cash_commission'` |

---

## 8. GAPS & REQUIREMENTS

| Gap | Classification | Required action |
|-----|---------------|-----------------|
| AI inference cost not logged | Requires external integration | Add token/cost logging to worker-groq (no PII, just token count + cost estimate) |
| No revenue aggregation queries | Not implemented | Create admin revenue views or API endpoints |
| No refund/chargeback handling | Not implemented | Add Dodo/NOWPayments refund webhook handlers |
| No pending payment state | Not implemented | Add `status` column to ledger with `pending`/`failed` values |
| No credit package UI | Not implemented | Build predefined credit package selection UI |
| No transaction history UI | Partially implemented | Build wallet transaction history view from `ledger` table |
| No revenue dashboard | Not implemented | Build management analytics (see PHASE4_GROWTH_ANALYTICS.md) |
| No cost per analysis calculation | Not implemented | Requires AI inference cost data first |

---

## 9. PRICING RULES (preserved, not changed)

| Rule | Value | Source |
|------|-------|--------|
| Credit price | $1.00 = 50 credits ($0.02/credit) | `treasury_transfer()` RPC logic |
| Min top-up | $2.00 | Dodo `p_amount_usd >= 2`; NOWPayments `$1.99 rejected` |
| Min VANT→Core transfer | $5.00 (250 credits) | `transfer_reserve_to_core()` |
| Min VANT→Alpha transfer | $10.00 (500 credits) | `transfer_reserve_to_vault()` |
| AI chat cost | 1 credit ($0.02) | `deduct_ai_credit()` |
| Auto-trade signal cost | 5 credits ($0.10) | `auto_trade_charge_signal()` |
| Auto-trade subscription | $19 / 30 days | `activate_auto_trade_subscription()` |
| Performance fee | 10% of net P&L > 0 | `auto_trade_close_position()` |
| Affiliate cash commission | $5 for top-up ≥ $50 | `apply_affiliate_rewards()` |

**No prices were changed in this audit. All pricing recommendations are documented in PHASE4_PRICING_STRATEGY.md.**

---

## 10. FINANCIAL COMPLIANCE NOTES

- All money mutations occur via `SECURITY DEFINER` RPCs with server-side authorization
- Frontend never sends balance or amount values that are trusted
- Webhook signatures validated before any credit grant
- Idempotency prevents double-crediting on webhook replay
- `admin_audit_log` provides append-only audit trail for admin credit adjustments
- No `service_role` key in frontend
- No client-side credit manipulation possible

**Regulated financial activities (payment processing, money transmission) require professional legal review for relevant jurisdictions. This audit does not constitute legal advice.**

---

**End of document.** No source files were modified.
