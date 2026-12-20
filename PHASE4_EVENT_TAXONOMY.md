# PHASE4_EVENT_TAXONOMY.md

BLACKVANT — Phase 4 Event Taxonomy
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Taxonomy definition only — no event tracking implemented yet

---

## 1. EXECUTIVE SUMMARY

This document defines a consistent event taxonomy for BLACKVANT growth analytics. It covers acquisition, onboarding, activation, monetization, retention, and affiliate events. No event tracking is currently implemented in the codebase. No production systems were modified.

---

## 2. EVENT DESIGN PRINCIPLES

| Principle | Rule |
|-----------|------|
| Consistent naming | snake_case, verb_noun pattern (e.g., `signup_completed`) |
| Documented properties | Every event has defined, typed properties |
| Duplicate control | Idempotent keys where applicable (payment_id, signal_id) |
| Accurate timestamps | Server-generated timestamps preferred; client clocks not trusted |
| Pseudonymous identifiers | User IDs are UUIDs; no emails or PII in event payloads |
| No sensitive content | AI prompt text never included in analytics |
| Trusted financial amounts | Only from server-side payment/ledger records, never client-reported |

---

## 3. EVENT TAXONOMY

### 3.1 Acquisition events

| Event | Trigger | Properties |
|-------|---------|------------|
| `acquisition_landing_view` | User lands on any public page | `path`, `referrer`, `utm_source`, `utm_medium`, `utm_campaign`, `timestamp` |
| `acquisition_referral_click` | User clicks an affiliate referral link | `referral_code`, `referrer_id`, `timestamp` |

### 3.2 Registration events

| Event | Trigger | Properties |
|-------|---------|------------|
| `signup_started` | User submits registration form | `email_domain` (pseudonymous), `has_referral_code` (boolean), `timestamp` |
| `signup_completed` | Supabase Auth signup succeeds | `user_id` (UUID), `has_referral_code` (boolean), `email_confirmed` (boolean), `timestamp` |

### 3.3 Onboarding events

| Event | Trigger | Properties |
|-------|---------|------------|
| `onboarding_completed` | User finishes onboarding flow | `steps_completed` (array), `market_interests` (array), `skipped_steps` (array), `timestamp` |
| `market_interest_selected` | User selects market interests | `interests` (array: btc, eth, gold, silver, macro), `timestamp` |

### 3.4 Activation events

| Event | Trigger | Properties |
|-------|---------|------------|
| `first_analysis_started` | User submits first AI analysis request | `user_id`, `market` (btc/eth/gold/silver/macro), `estimated_credits`, `timestamp` |
| `first_analysis_completed` | First AI analysis returns successfully | `user_id`, `credits_consumed`, `response_received` (boolean), `timestamp` |
| `first_analysis_failed` | First AI analysis returns error | `user_id`, `error_code` (insufficient_credits/upstream_error/unauthorized), `credits_available`, `timestamp` |

### 3.5 AI usage events

| Event | Trigger | Properties |
|-------|---------|------------|
| `ai_analysis_started` | Any AI analysis request | `user_id`, `market`, `estimated_credits`, `timestamp` |
| `ai_analysis_completed` | AI analysis returns successfully | `user_id`, `credits_consumed`, `timestamp` |
| `ai_analysis_failed` | AI analysis returns error | `user_id`, `error_code`, `credits_available`, `timestamp` |
| `credit_balance_insufficient` | User attempts analysis with 0 credits | `user_id`, `credits_available`, `timestamp` |

### 3.6 Monetization events

| Event | Trigger | Properties |
|-------|---------|------------|
| `topup_started` | User initiates credit top-up | `user_id`, `amount_usd`, `provider` (dodo/nowpayments), `timestamp` |
| `payment_pending` | Payment created, awaiting confirmation | `user_id`, `payment_id`, `provider`, `amount_usd`, `timestamp` |
| `payment_confirmed` | Webhook confirms payment | `user_id`, `payment_id`, `provider`, `amount_usd`, `credits_granted`, `timestamp` |
| `credits_granted` | Credits added to user wallet | `user_id`, `wallet` (core_node/alpha_vault/vant_reserve), `amount`, `type` (topup/welcome_bonus/affiliate_*), `timestamp` |
| `refund_completed` | Refund or chargeback processed | `user_id`, `payment_id`, `amount_usd`, `reason`, `timestamp` |

### 3.7 Retention events

| Event | Trigger | Properties |
|-------|---------|------------|
| `repeat_analysis_completed` | User completes 2nd+ AI analysis | `user_id`, `analysis_number`, `credits_consumed`, `timestamp` |
| `return_visit` | User returns after inactivity | `user_id`, `days_since_last_visit`, `timestamp` |

### 3.8 Affiliate events

| Event | Trigger | Properties |
|-------|---------|------------|
| `affiliate_referral_registered` | Referred user signs up | `referrer_id`, `referred_user_id`, `referral_code`, `timestamp` |
| `affiliate_qualified_topup` | Referred user completes first top-up | `referrer_id`, `referred_user_id`, `amount_usd`, `tier_paid`, `timestamp` |
| `affiliate_commission_earned` | Affiliate commission calculated | `referrer_id`, `tier`, `amount_credits`, `amount_usd`, `timestamp` |
| `affiliate_commission_paid` | Commission settled to settlement_vault | `referrer_id`, `amount_usd`, `timestamp` |

---

## 4. EVENT PROPERTIES SCHEMA

### Common properties (all events)

| Property | Type | Description |
|----------|------|-------------|
| `event_name` | string | Event name from taxonomy |
| `event_timestamp` | ISO-8601 | Server-generated timestamp |
| `user_id` | UUID | Pseudonymous user identifier (nullable for pre-auth events) |
| `session_id` | UUID | Session identifier (nullable) |

### Event-specific properties

| Event | Required properties | Optional properties |
|-------|-------------------|-------------------|
| `acquisition_landing_view` | `path`, `timestamp` | `referrer`, `utm_source`, `utm_medium`, `utm_campaign` |
| `signup_completed` | `user_id`, `timestamp` | `has_referral_code`, `email_confirmed` |
| `first_analysis_completed` | `user_id`, `credits_consumed`, `timestamp` | `market` |
| `first_analysis_failed` | `user_id`, `error_code`, `credits_available`, `timestamp` | — |
| `payment_confirmed` | `user_id`, `payment_id`, `provider`, `amount_usd`, `timestamp` | `credits_granted` |
| `credits_granted` | `user_id`, `wallet`, `amount`, `type`, `timestamp` | — |
| `affiliate_referral_registered` | `referrer_id`, `referred_user_id`, `referral_code`, `timestamp` | — |

---

## 5. DUPLICATE CONTROL

| Scenario | Control mechanism |
|----------|-------------------|
| Webhook replay (payment) | Server-side idempotency per `payment_id` (existing `ON CONFLICT DO NOTHING`) |
| Client retry (top-up) | Client should disable submit button during request; no auto-retry without user confirmation |
| Double page view | Client-side deduplication within 5-second window for same event |
| Signal charge (auto-trade) | Server-side idempotency per `signal_id` (existing `UNIQUE signal_id`) |

---

## 6. DATA GOVERNANCE

| Rule | Implementation |
|------|---------------|
| No AI prompt content | Worker-groq does not log prompts; analytics capture only metadata (count, success/failure) |
| No PII | Emails, names, and payment details never included in event payloads |
| Pseudonymous IDs | `user_id` is a UUID; no email or username in events |
| Trusted financial amounts | `amount_usd`, `credits_granted` come from server-side payment/ledger records only |
| Timestamp accuracy | Server-generated timestamps preferred; client timestamps marked as `client_timestamp` if used |
| Event storage | To be determined — local storage + periodic sync, or analytics endpoint |

---

## 7. IMPLEMENTATION REQUIREMENTS

| Component | Requirement | DB changes? |
|-----------|-------------|-------------|
| Event capture client | React instrumentation (wrappers around key actions) | No |
| Event capture server | Worker-groq logs AI request outcomes | No |
| Event pipeline | Endpoint or local storage + sync | Depends on chosen solution |
| Event schema validation | Validate required properties before sending | No |
| Retention policy | Events retained for analysis period; no indefinite storage | No |

---

**End of document.** No event tracking was implemented. No source files were modified.
