# PHASE4_PRICING_STRATEGY.md

BLACKVANT — Phase 4 Pricing Strategy
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Strategy document only — no live prices or payment settings modified

---

## 1. EXECUTIVE SUMMARY

BLACKVANT operates a credit-based monetization model: users purchase USD top-ups, convert to credits at $1.00 = 50 credits, and spend credits on AI analysis (1 credit/message) and auto-trade signals (5 credits/signal). Auto-trade requires a $19/30-day subscription.

This document evaluates the current model, presents three scenarios (conservative, base case, growth case), and makes packaging recommendations. All scenarios explicitly state assumptions. **No live prices were changed. No hypothetical projections are presented as actual revenue forecasts.**

---

## 2. CURRENT PRICING MODEL (audited, preserved)

| Element | Current value | Source |
|---------|--------------|--------|
| Credit conversion | $1.00 = 50 credits ($0.02/credit) | `treasury_transfer()` RPC |
| AI chat message | 1 credit ($0.02) | `deduct_ai_credit()` RPC |
| Auto-trade signal | 5 credits ($0.10) | `auto_trade_charge_signal()` RPC |
| Auto-trade subscription | $19 / 30 days | `activate_auto_trade_subscription()` RPC |
| Minimum top-up | $2.00 | Dodo `p_amount_usd >= 2`; NOWPayments rejects < $2 |
| Min VANT→Core transfer | $5.00 (250 credits) | `transfer_reserve_to_core()` |
| Min VANT→Alpha transfer | $10.00 (500 credits) | `transfer_reserve_to_vault()` |
| Performance fee | 10% of net P&L > 0 | `auto_trade_close_position()` |
| Affiliate cash commission | $5 for top-up ≥ $50 (L1) | `apply_affiliate_rewards()` |

**No prices were changed in this document.**

---

## 3. MODEL SUSTAINABILITY EVALUATION

### Strengths of current model

- **Pay-as-you-go alignment:** Users pay only for AI usage they actually consume
- **Low entry barrier:** $2.00 minimum top-up; 50 free welcome credits
- **No subscription lock-in:** Users can stop using without recurring charges
- **Transparent credit conversion:** Fixed $1 = 50 credits; no hidden markup
- **Idempotent payments:** No double-charging on webhook replay

### Risks and limitations

| Risk | Impact | Mitigation |
|------|--------|------------|
| AI inference cost per request unknown | Cannot determine if $0.02/credit covers DeepSeek costs | Log token usage in worker-groq; calculate cost per request |
| No predefined credit packages | Users must enter custom amounts; higher friction | Add package UI ($2, $5, $10, $25, $50, $100) |
| No credit expiry | Unused credits represent indefinite liability | Not required; no expiry policy (avoids regulatory complexity) |
| Minimum transfer creates idle USD | Users may leave small VANT Reserve balances | Allow custom amounts below $5 with proportional credits |
| Performance fee only on profitable trades | Unpredictable platform revenue | Not a user-facing risk; platform-side only |
| No refund/chargeback handling | Disputes may result in unrecovered costs | Add refund webhook handlers |

### Verdict

The credit-based model is commercially viable for an AI market intelligence product, provided that:
1. AI inference cost per request is measured and remains below $0.02/credit
2. Credit purchase friction is reduced (package UI, in-context top-up prompts)
3. Payment costs (Dodo/NOWPayments fees) are understood and factored into margins

Monthly subscriptions are **not recommended** at this stage. The credit model aligns better with occasional AI analysis usage patterns.

---

## 4. SCENARIOS

All scenarios are illustrative planning models. Assumptions are explicitly stated. No actual revenue data exists to validate these scenarios.

### Scenario 1 — Conservative

| Assumption | Value | Basis |
|------------|-------|-------|
| Monthly active users | 100 | Early-stage product |
| Activated users (first AI analysis) | 30 (30%) | Registration-to-activation target |
| Paying users (top-up) | 10 (10% of MAU) | Low conversion at early stage |
| Average top-up per paying user | $10 | Near minimum ($2–$5 range) |
| Monthly gross revenue | $100 | 10 × $10 |
| AI analyses per month | 300 | 3 per activated user |
| Credits consumed per month | 300 | 1 credit per analysis |
| Credit revenue equivalent | $6 | 300 × $0.02 |
| AI inference cost per analysis | $0.01 | Assumed (not measured) |
| Monthly AI inference cost | $3 | 300 × $0.01 |
| Payment processing fees (est. 3%) | $3 | 3% of $100 |
| Affiliate commissions (est.) | $5 | 1 cash commission |
| Monthly contribution | ~$89 | $100 − $3 − $3 − $5 |
| Contribution margin | ~89% | $89 / $100 |

**Key assumptions:**
- Users top up small amounts frequently
- AI inference cost is low (DeepSeek chat model)
- Minimal affiliate activity
- No refunds or chargebacks

### Scenario 2 — Base Case

| Assumption | Value | Basis |
|------------|-------|-------|
| Monthly active users | 1,000 | Growth stage |
| Activated users | 300 (30%) | Same activation rate |
| Paying users | 100 (10% of MAU) | Same conversion rate |
| Average top-up per paying user | $25 | Mix of $10, $25, $50 packages |
| Monthly gross revenue | $2,500 | 100 × $25 |
| AI analyses per month | 3,000 | 10 per activated user |
| Credits consumed per month | 3,000 | 1 credit per analysis |
| Credit revenue equivalent | $60 | 3,000 × $0.02 |
| AI inference cost per analysis | $0.01 | Assumed (not measured) |
| Monthly AI inference cost | $30 | 3,000 × $0.01 |
| Payment processing fees (est. 3%) | $75 | 3% of $2,500 |
| Affiliate commissions (est.) | $50 | 10 cash commissions |
| Monthly contribution | ~$2,345 | $2,500 − $30 − $75 − $50 |
| Contribution margin | ~94% | $2,345 / $2,500 |

**Key assumptions:**
- Credit packages increase average top-up to $25
- Higher engagement (10 analyses per activated user)
- Moderate affiliate program participation

### Scenario 3 — Growth Case

| Assumption | Value | Basis |
|------------|-------|-------|
| Monthly active users | 10,000 | Scale stage |
| Activated users | 3,000 (30%) | Same activation rate |
| Paying users | 1,000 (10% of MAU) | Same conversion rate |
| Average top-up per paying user | $50 | Larger packages, repeat purchases |
| Monthly gross revenue | $50,000 | 1,000 × $50 |
| AI analyses per month | 30,000 | 10 per activated user |
| Credits consumed per month | 30,000 | 1 credit per analysis |
| Credit revenue equivalent | $600 | 30,000 × $0.02 |
| AI inference cost per analysis | $0.01 | Assumed (not measured) |
| Monthly AI inference cost | $300 | 30,000 × $0.01 |
| Payment processing fees (est. 3%) | $1,500 | 3% of $50,000 |
| Affiliate commissions (est.) | $1,000 | 200 cash commissions |
| Monthly contribution | ~$47,200 | $50,000 − $300 − $1,500 − $1,000 |
| Contribution margin | ~94% | $47,200 / $50,000 |

**Key assumptions:**
- Significant scale with stable unit economics
- Repeat purchases drive average top-up to $50
- Affiliate program scales with user base

### Scenario comparison

| Metric | Conservative | Base Case | Growth Case |
|--------|-------------|-----------|-------------|
| Monthly active users | 100 | 1,000 | 10,000 |
| Monthly gross revenue | $100 | $2,500 | $50,000 |
| Contribution margin | ~89% | ~94% | ~94% |
| Key driver | Small top-ups | Credit packages | Scale + repeat purchases |

---

## 5. RECOMMENDED CREDIT PACKAGES

Recommended package structure (UI only — no price changes to backend):

| Package | USD | Credits | Effective price/credit | Min transfer |
|---------|-----|---------|----------------------|-------------|
| Starter | $5 | 250 | $0.020 | VANT→Core ($5 min) |
| Standard | $10 | 500 | $0.020 | VANT→Core ($5 min) |
| Popular | $25 | 1,250 | $0.020 | VANT→Core ($5 min) |
| Pro | $50 | 2,500 | $0.020 | VANT→Alpha ($10 min) |
| Power | $100 | 5,000 | $0.020 | VANT→Alpha ($10 min) |

**All packages maintain the $1 = 50 credits conversion. No bonus credits or discounts are recommended without cost analysis.**

### Implementation requirements (UI only)

1. **Package selection UI** in `/treasury` top-up flow
2. **Custom amount option** retained (for amounts outside packages)
3. **Clear display:** credits received, USD amount, effective price per credit
4. **No misleading discount claims** — all packages at same $0.02/credit rate
5. **In-context top-up prompt** when AI analysis fails due to insufficient credits

---

## 6. SUBSCRIPTION EVALUATION

### Monthly subscription (NOT recommended)

| Consideration | Assessment |
|---------------|------------|
| User fit | Poor — AI analysis usage is occasional, not daily |
| Revenue predictability | Low — churn would be high without daily value |
| Implementation complexity | High — recurring billing, cancellation, proration |
| Competitive differentiation | Low — many AI tools offer subscriptions |
| Recommendation | Do not implement; keep credit-based model |

### Auto-Trade $19/30-day subscription (KEEP)

| Consideration | Assessment |
|---------------|------------|
| User fit | Good — active traders need ongoing market access |
| Revenue predictability | Medium — 30-day access with renewal |
| Current implementation | Operational (Dodo recurring + NOWPayments fallback) |
| Recommendation | Keep as-is; no changes |

---

## 7. RISKS

| Risk | Likelihood | Impact | Mitigation |
|------|-----------|--------|------------|
| AI inference cost > $0.02/credit | Medium | High | Measure cost per request; adjust credit pricing if needed |
| Payment processing fees reduce margin | Medium | Medium | Negotiate rates; consider bundled packages |
| User top-up friction | High | Medium | Add package UI; in-context top-up prompts |
| Chargebacks/refunds | Low | Medium | Add refund webhook handlers; clear terms |
| Credit liability (unredeemed credits) | Low | Low | No expiry policy; credits have no cash value |

---

## 8. IMPLEMENTATION REQUIREMENTS

| Change | Type | Approval needed? |
|--------|------|------------------|
| Credit package UI (frontend only) | UI improvement | No |
| In-context top-up prompt (frontend only) | UI improvement | No |
| Event tracking for top-ups | Analytics | No |
| AI inference cost logging | Worker-groq change | No (no secrets) |
| Revenue aggregation queries | Admin API | No (read-only) |
| Price changes to credit conversion | Backend + DB | **Yes — explicit business approval** |
| Subscription pricing changes | Backend | **Yes — explicit business approval** |
| New payment packages in Dodo/NOWPayments | External integration | **Yes — provider configuration** |

---

## 9. APPROVAL MATRIX

| Action | Can implement? | Approval required from |
|--------|---------------|----------------------|
| Credit package UI | Yes | Product |
| In-context top-up prompt | Yes | Product |
| Event tracking | Yes | Engineering + Privacy |
| Price changes | No | Business leadership + Legal |
| New payment products | No | Business leadership + Payment providers |
| Subscription model change | No | Business leadership |

---

**End of document.** No live prices or payment settings were modified.
