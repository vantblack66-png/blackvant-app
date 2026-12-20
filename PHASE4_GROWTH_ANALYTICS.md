# PHASE4_GROWTH_ANALYTICS.md

BLACKVANT — Phase 4 Growth Analytics
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Architecture definition only — no production dashboard built yet

---

## 1. EXECUTIVE SUMMARY

This document defines the management analytics architecture for BLACKVANT — a set of admin-only reports that help operators understand business health. All metrics are calculated from actual data. Missing information is explicitly identified. No KPIs are fabricated. No production systems were modified.

---

## 2. ANALYTICS PRINCIPLES

| Principle | Application |
|-----------|-------------|
| Actual data only | No fabricated metrics; if no event exists, the KPI is marked "not measurable" |
| Admin-only access | Role-based restriction via `profiles.role = 'admin'` |
| No cross-user exposure | One user's private data never visible to another user |
| Privacy-aligned | No AI prompt content; no PII in analytics payloads |
| Financial amounts from trusted sources | Only verified payment/ledger data, never client-reported |

---

## 3. DASHBOARD MODULES

### Module A — User Growth

| Metric | Definition | Data source | Measurable? |
|--------|-----------|-------------|-------------|
| Total registered users | Count of `profiles` rows | `public.profiles` | Yes |
| New registrations (period) | `profiles.created_at` grouped by day/week/month | `public.profiles` | Yes |
| Activated users | Users with `first_analysis_completed` event | Event tracking (not implemented) | No |
| Active users (30-day) | Users with activity in last 30 days | Event tracking (not implemented) | No |
| Returning users | Users with repeat sessions | Event tracking (not implemented) | No |

### Module B — AI Usage

| Metric | Definition | Data source | Measurable? |
|--------|-----------|-------------|-------------|
| Total AI requests | Count of `deduct_ai_credit` calls | Worker-groq logs (not implemented) | No |
| Successful analysis requests | Credit deducted + DeepSeek 200 response | Worker-groq logs (not implemented) | No |
| Failed requests | 402/502/401 responses from worker | Worker-groq logs (not implemented) | No |
| Credits consumed | Sum of `ai_chat` ledger deductions | `public.ledger` (type = 'ai_chat') | Partially |
| Average credits per analysis | Total `ai_chat` deductions / successful analyses | Ledger + worker logs | Partially |

### Module C — Monetization

| Metric | Definition | Data source | Measurable? |
|--------|-----------|-------------|-------------|
| Gross top-up sales | Sum of settled payment amounts | `dodo_payments.amount_usd` + `payment_intents.amount_usd` | Partially |
| Net collected revenue | Gross − refunds − adjustments | Same tables; no refund handler | Partially (no refunds yet) |
| Number of paying users | Distinct users with successful payments | Payment tables by `user_id` | Partially |
| Average top-up amount | `AVG(amount_usd)` per paying user | Payment tables | Partially |
| Repeat purchases | Users with ≥2 successful top-ups | Payment tables | Partially |
| Refunds | Refund/chargeback volume | No refund handler | No |

### Module D — Unit Economics

| Metric | Definition | Data source | Measurable? |
|--------|-----------|-------------|-------------|
| AI inference cost | Token count × model rate | Worker-groq logs (not implemented) | No |
| Cost per analysis | AI cost / successful analyses | Worker-groq logs | No |
| Variable infrastructure cost | Hosting + market data + payment fees | Provider billing (not integrated) | No |
| Gross margin | (Revenue − COGS) / Revenue | Requires all cost data | No |
| Contribution margin | Gross margin − affiliate commissions | Requires cost data | No |

### Module E — Affiliate

| Metric | Definition | Data source | Measurable? |
|--------|-----------|-------------|-------------|
| Referral registrations | Users with `referred_by` not null | `public.profiles.referred_by` | Yes |
| Qualified top-ups | Referred users with successful payments | `affiliate_reward_events` + payment tables | Partially |
| Commission obligations | Pending affiliate rewards | `affiliate_reward_events` table | Partially |
| Commission paid | Settled affiliate commissions | `affiliate_reward_events` + `settlement_vault` | Partially |
| Affiliate performance | Referrals per affiliate, conversion rate | `profiles.referral_code` + events | Partially |

### Module F — Retention

| Metric | Definition | Data source | Measurable? |
|--------|-----------|-------------|-------------|
| Day 1 retention | Users returning within 24h of signup | Event tracking (not implemented) | No |
| Day 7 retention | Users returning within 7 days | Event tracking (not implemented) | No |
| Day 30 retention | Users returning within 30 days | Event tracking (not implemented) | No |
| Repeat analysis rate | Users with ≥2 analyses | `ledger` type='ai_chat' count per user | Partially |
| Repeat purchase rate | Users with ≥2 top-ups | Payment tables | Partially |

---

## 4. IMPLEMENTATION REQUIREMENTS

### Backend (admin API)

| Endpoint | Purpose | Auth | DB tables |
|----------|---------|------|-----------|
| `GET /api/admin/growth/users` | User growth metrics | Admin role | `profiles` |
| `GET /api/admin/growth/ai-usage` | AI usage metrics | Admin role | `ledger` + worker logs |
| `GET /api/admin/growth/monetization` | Revenue metrics | Admin role | `dodo_payments`, `payment_intents` |
| `GET /api/admin/growth/unit-economics` | Margin metrics | Admin role | All cost + revenue tables |
| `GET /api/admin/growth/affiliate` | Affiliate metrics | Admin role | `affiliate_reward_events`, `profiles` |
| `GET /api/admin/growth/retention` | Retention metrics | Admin role | Event tracking (not implemented) |

### Frontend (admin dashboard)

| Component | Purpose | Access |
|-----------|---------|--------|
| Growth overview | Key metrics summary | Admin only |
| User growth chart | Registrations over time | Admin only |
| AI usage chart | Analyses, credits consumed | Admin only |
| Revenue chart | Gross/net revenue over time | Admin only |
| Affiliate report | Referrals, commissions | Admin only |
| Retention cohort | Day 1/7/30 retention | Admin only |

### Security

| Control | Implementation |
|---------|---------------|
| Role-based access | `profiles.role = 'admin'` check (existing `is_admin()` RPC) |
| JWT validation | Supabase Auth token verification |
| No PII exposure | Aggregate metrics only; no user-level private data |
| Cache control | `Cache-Control: no-store` on all analytics endpoints |
| CORS | Restricted to `blackvant.space` and `www.blackvant.space` |

---

## 5. METRICS NOT YET MEASURABLE (gap analysis)

| Metric | Why not measurable | Required to measure |
|--------|-------------------|-------------------|
| Activated users | No `first_analysis_completed` event | Event tracking implementation |
| Active users (DAU/WAU/MAU) | No session/activity events | Event tracking + session capture |
| Day 1/7/30 retention | No signup + activity timestamp pairing | Event tracking + cohort analysis |
| Cost per analysis | No AI inference cost logging | Worker-groq token/cost logging |
| Gross margin | No cost data | All variable cost tracking |
| CAC | No marketing spend data | Marketing attribution + spend integration |
| LTV | Insufficient historical data | 6+ months of retention + revenue data |
| Refund rate | No refund handler | Refund/chargeback webhook handling |

---

## 6. DATA FRESHNESS & ACCURACY

| Aspect | Policy |
|--------|--------|
| Real-time | No — analytics are batch-computed, not real-time |
| Delay | Metrics reflect completed transactions only (webhook-confirmed) |
| Idempotency | Payment data deduplicated by `payment_id`/`order_id` |
| Backfilling | Historical data available from ledger/payment tables from launch |
| Data validation | Server-side only; client-reported values never trusted |

---

## 7. PRIVACY & COMPLIANCE

| Requirement | Implementation |
|-------------|---------------|
| No AI prompt content in analytics | Worker-groq does not log prompts; analytics only capture metadata (request count, success/failure) |
| No PII in dashboards | Aggregate counts only; no emails, names, or user-level financial details |
| Admin role restriction | `is_admin()` RPC check on all analytics endpoints |
| Audit log | Admin access to analytics should be logged in `admin_audit_log` |
| Data retention | Analytics data derived from transaction tables; follows same retention as source data |

---

**End of document.** No production dashboard was built. No metrics were fabricated.
