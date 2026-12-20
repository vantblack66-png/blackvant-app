# PHASE4_UNIT_ECONOMICS.md

BLACKVANT — Phase 4 Unit Economics
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Framework and incomplete calculations — no cost data available for AI inference

---

## 1. EXECUTIVE SUMMARY

This document defines the unit economics model for BLACKVANT and calculates metrics where data permits. **Critical cost data (AI inference cost per request, payment processing fees, market data API costs) is not currently tracked or available.** All cost-based calculations are marked as incomplete with required data sources identified.

No production systems were modified. No financial data was fabricated.

---

## 2. REVENUE SIDE (quantifiable from existing data)

### Revenue per credit

| Metric | Value | Source |
|--------|-------|--------|
| Credit price equivalent | $0.02/credit | $1.00 = 50 credits (fixed in `treasury_transfer()`) |
| AI chat revenue per message | $0.02 | 1 credit × $0.02 |
| Auto-trade signal revenue | $0.10 | 5 credits × $0.02 |
| Subscription revenue | $19.00 | Per 30-day period |

### Revenue per top-up

| Metric | Value | Source |
|--------|-------|--------|
| Minimum top-up | $2.00 | Dodo/NOWPayments minimum |
| Credits from min top-up (via Core) | 100 credits | $2 × 50 (but min transfer is $5 = 250 credits) |
| Practical minimum credit purchase | 250 credits | $5.00 minimum VANT→Core transfer |

### Gross revenue per paying user

Not calculable — no aggregated payment data by user. Required query:
```sql
SELECT user_id, SUM(amount_usd) as gross_revenue
FROM (
  SELECT user_id, amount_usd FROM dodo_payments WHERE status = 'succeeded'
  UNION ALL
  SELECT user_id, amount_usd FROM payment_intents WHERE status = 'paid'
  UNION ALL
  SELECT user_id, amount_usd FROM auto_trade_subscriptions
) combined
GROUP BY user_id
```

---

## 3. COST SIDE (incomplete — data unavailable)

### AI inference cost

| Component | Status | Required data |
|-----------|--------|---------------|
| DeepSeek API cost per request | Not tracked | DeepSeek usage logs (token count × model rate) |
| Average tokens per AI request | Not measured | Worker-groq does not log token counts |
| Cost per AI analysis | Not calculable | Requires token cost + request count |

**Data source needed:** `worker-groq/src/index.js` does not log DeepSeek token usage or API cost. Must add logging (non-PII: token count, model, estimated cost) to calculate cost per analysis.

### Payment processing fees

| Component | Status | Required data |
|-----------|--------|---------------|
| Dodo processing fee % | Not recorded | Dodo fee schedule; not stored in `dodo_payments` |
| NOWPayments processing fee % | Not recorded | NOWPayments fee schedule; not stored in `payment_intents` |
| Average fee per top-up | Not calculable | Requires provider fee data |

### Market data API costs

| Component | Status | Required data |
|-----------|--------|---------------|
| Binance WebSocket | Free (public API) | None needed |
| gold-api.com | Free (no key) | None needed |
| Twelve Data forex | 8 credits/min free plan | API key not configured; cost unknown if upgraded |

### Infrastructure costs

| Component | Status | Required data |
|-----------|--------|---------------|
| Cloudflare Pages hosting | Not tracked | Cloudflare billing |
| Supabase database | Not tracked | Supabase usage metrics |
| Worker-groq execution | Not tracked | Cloudflare Workers billing |

### Affiliate costs (quantifiable from ledger)

| Component | Calculation | Data available? |
|-----------|-------------|-----------------|
| Credit rewards (opportunity cost) | `affiliate_reward_events.amount` × $0.02/credit | Yes (ledger) |
| Cash commissions ($5 per $50+ top-up) | Count × $5.00 | Yes (ledger, `affiliate_cash_commission` type) |

---

## 4. UNIT ECONOMICS FORMULAS

### Per analysis

| Metric | Formula | Calculable? |
|--------|---------|-------------|
| Revenue per analysis | 1 credit × $0.02 = $0.02 | Yes |
| AI inference cost per analysis | Token count × model rate | No (not tracked) |
| Payment cost allocation per analysis | Top-up fees / total analyses | No (fee data not recorded) |
| Gross margin per analysis | $0.02 − AI cost − payment allocation | No (cost data missing) |
| Contribution margin per analysis | Gross margin − affiliate allocation | No |

### Per paying user

| Metric | Formula | Calculable? |
|--------|---------|-------------|
| Revenue per paying user | Total top-up USD / paying user count | No (no aggregation) |
| Average credit consumption | Total credits consumed / paying users | Partially (ledger exists; no aggregation) |
| Gross margin per user | Revenue per user − costs per user | No |

### Per period (monthly)

| Metric | Formula | Calculable? |
|--------|---------|-------------|
| Gross Revenue | Sum of settled payments | Partially (tables exist; no query built) |
| Net Revenue | Gross − refunds − adjustments | Partially (no refund handler) |
| Contribution | Net Revenue − variable costs − affiliate commissions | No (cost data missing) |
| Gross Margin % | (Gross Revenue − COGS) / Gross Revenue × 100 | No |
| CAC | Marketing spend / new paying users | No (no marketing spend data) |
| LTV | Not calculable — insufficient historical data | No |

---

## 5. CALCULATIONS WHERE DATA PERMITS

### Credit value economics

| Item | Value | Basis |
|------|-------|-------|
| Cost to user per AI message | $0.02 | 1 credit × $0.02 |
| Cost to user per auto-trade signal | $0.10 | 5 credits × $0.02 |
| Welcome bonus value | $1.00 | 50 credits × $0.02 |
| Tier 1 affiliate credit reward value | $1.80 | 90 credits × $0.02 |
| Tier 2 affiliate credit reward value | $0.20 | 10 credits × $0.02 |
| Tier 3 affiliate credit reward value | $0.10 | 5 credits × $0.02 |
| Tier 4 affiliate credit reward value | $0.04 | 2 credits × $0.02 |

### Affiliate cost economics (quantifiable)

| Metric | Formula | Data source |
|--------|---------|-------------|
| Credit rewards cost per top-up | Varies by tier | `affiliate_reward_events` table |
| Cash commission cost per $50+ top-up | $5.00 | `affiliate_cash_commission` ledger entries |
| Total affiliate cost per period | Sum of credit rewards × $0.02 + cash commissions | `ledger` + `affiliate_reward_events` |

---

## 6. MISSING DATA & REQUIRED INSTRUMENTATION

### Priority 1 — AI inference cost (blocks all margin calculations)

| Data point | Where to capture | Implementation |
|------------|-----------------|----------------|
| DeepSeek tokens per request | Worker-groq response headers | Log `X-Token-Count` or parse usage from DeepSeek response |
| Estimated cost per request | Worker-groq | Apply DeepSeek model pricing to token count |
| Request success/failure | Worker-groq | Already returns HTTP status; log to server-side |
| User ID per request | Worker-groq (JWT already verified) | Available; do not log prompts |

### Priority 2 — Payment processing fees

| Data point | Where to capture | Implementation |
|------------|-----------------|----------------|
| Dodo fee per transaction | Dodo webhook response | Store `fee_usd` in `dodo_payments` |
| NOWPayments fee per transaction | NOWPayments IPN | Store `fee_usd` in `payment_intents` |
| Fee percentage | Provider fee schedules | Document in code comments |

### Priority 3 — Revenue aggregation

| Query | Tables | Implementation |
|-------|--------|---------------|
| Daily gross revenue | `dodo_payments`, `payment_intents`, `auto_trade_subscriptions` | Admin API endpoint |
| Paying users by period | Same tables | Admin API endpoint |
| Average top-up amount | Same tables | Admin API endpoint |

---

## 7. INCOMPLETE CALCULATIONS SUMMARY

| Calculation | Status | Missing data |
|-------------|--------|--------------|
| Cost per AI analysis | ❌ Incomplete | DeepSeek token usage/cost |
| Gross margin per analysis | ❌ Incomplete | AI inference cost |
| Revenue per paying user | ❌ Incomplete | Payment aggregation query |
| Gross margin percentage | ❌ Incomplete | All cost data |
| CAC | ❌ Incomplete | Marketing spend data |
| LTV | ❌ Incomplete | Historical retention data |
| Contribution margin | ❌ Incomplete | All variable cost data |
| Credit rewards cost | ✅ Complete | `affiliate_reward_events` + $0.02/credit |
| Cash commission cost | ✅ Complete | `affiliate_cash_commission` ledger |

---

## 8. RECOMMENDATIONS

1. **Add AI inference cost logging to worker-groq** — log token count and estimated cost per request (no PII, no prompt content)
2. **Add payment fee tracking** — store fee amounts in `dodo_payments` and `payment_intents`
3. **Build revenue aggregation queries** — admin API for daily gross revenue, paying users, average top-up
4. **Calculate unit economics monthly** — once cost data is available, compute gross margin, contribution margin, cost per analysis
5. **Do not present projections as forecasts** — all scenario numbers are illustrative until validated by actual measured data

---

**End of document.** No financial data was fabricated. No source files were modified.
