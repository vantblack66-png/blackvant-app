# PHASE4_SECURITY_REPORT.md

BLACKVANT — Phase 4 Security Report
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Security audit — no production changes made

---

## 1. EXECUTIVE SUMMARY

This report documents the security posture of BLACKVANT's authentication, authorization, payment, credit ledger, and data handling systems as they exist in the current codebase. No production systems were modified. No new vulnerabilities were introduced. All existing security controls are preserved.

---

## 2. AUTHENTICATION

### Supabase Auth (operational)

| Control | Implementation | Status |
|---------|---------------|--------|
| Provider | Supabase Auth (email/password) | ✅ Operational |
| Client library | `@supabase/supabase-js` with `persistSession`, `autoRefreshToken`, `detectSessionInUrl` | ✅ Operational |
| Session management | `useAuthStore` Zustand store with `init`, `signIn`, `signUp`, `signOut` | ✅ Operational |
| Auth states | `loading`, `authenticated`, `unauthenticated`, `disabled` | ✅ Operational |
| Disabled mode | App runs open when `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` missing | ✅ By design (build safety) |
| Email confirmation | Enabled by default; configurable in Supabase Dashboard | ✅ Operational |
| Password reset | `resetPasswordForEmail` with redirect to `/login?reset=1` | ✅ Operational |
| Error mapping | Supabase error codes → user-friendly codes (`invalid_credentials`, `email_not_confirmed`, `weak_password`, `rate_limit`, `invalid_email`, `network`, `unknown`) | ✅ Operational |

### Referral capture (secure)

| Control | Implementation | Status |
|---------|---------------|--------|
| Referral code from URL | `?ref=CODE` and hash query parsing | ✅ Operational |
| Code normalization | Uppercase, A-Z0-9 only, max 16 chars | ✅ Operational |
| Storage | `localStorage` with memory fallback | ✅ Operational |
| URL cleanup | `replaceState` removes `ref` parameter after capture | ✅ Operational |
| Referral metadata | Sent to Supabase Auth as `raw_user_meta_data.referral_code` | ✅ Operational |
| Clear after signup | `clearStoredReferral()` called after successful registration | ✅ Operational |

---

## 3. AUTHORIZATION & ROW LEVEL SECURITY

### RLS model (3-layer)

| Layer | Implementation | Status |
|-------|---------------|--------|
| Layer 1 | GRANT column-level access to tables | ✅ Operational |
| Layer 2 | RLS row-level policies (`user_id = auth.uid()`) | ✅ Operational |
| Layer 3 | Trigger guard on `profiles.role` changes | ✅ Operational |

### Tables with RLS

| Table | RLS enabled | Policy | Status |
|-------|-------------|--------|--------|
| `profiles` | Yes | Authenticated can SELECT + UPDATE own `display_name` | ✅ Operational |
| `treasury` | Yes | Per-user access | ✅ Operational |
| `ledger` | Yes | Per-user access | ✅ Operational |
| `dodo_payments` | Yes | `service_role` only | ✅ Operational |
| `payment_intents` | Yes | Per-user access | ✅ Operational |
| `affiliate_reward_events` | Yes | `service_role` only | ✅ Operational |
| `auto_trade_subscriptions` | Yes | `user_id = auth.uid()` | ✅ Operational |
| `auto_trade_signals` | Yes | `user_id = auth.uid()` | ✅ Operational |
| `auto_trade_charges` | Yes | `user_id = auth.uid()` | ✅ Operational |
| `auto_trade_positions` | Yes | `user_id = auth.uid()` | ✅ Operational |
| `binance_api_keys` | Yes | `service_role` only | ✅ Operational |
| `auto_trade_security_log` | Yes | `service_role` only | ✅ Operational |
| `platform_settlement_vault` | Yes | `service_role` only | ✅ Operational |
| `platform_ledger` | Yes | `service_role` only | ✅ Operational |

### SECURITY DEFINER RPCs (money operations)

| RPC | Purpose | Executable by | Status |
|-----|---------|---------------|--------|
| `deduct_ai_credit()` | Deduct 1 credit for AI chat | `authenticated` | ✅ Operational |
| `treasury_transfer()` | Transfer between wallets | `authenticated`, `service_role` | ✅ Operational |
| `transfer_reserve_to_core()` | VANT Reserve → Core Node | `authenticated`, `service_role` | ✅ Operational |
| `transfer_reserve_to_vault()` | VANT Reserve → Alpha Vault | `authenticated`, `service_role` | ✅ Operational |
| `transfer_vault_to_reserve()` | Alpha Vault → VANT Reserve | `authenticated`, `service_role` | ✅ Operational |
| `dodo_topup()` | Dodo webhook credit grant | `service_role` only | ✅ Operational |
| `credit_topup()` | NOWPayments webhook credit grant | `service_role` only | ✅ Operational |
| `apply_affiliate_rewards()` | Affiliate tier rewards | `service_role` only | ✅ Operational |
| `admin_add_credits()` | Admin credit adjustment | `authenticated` (role-checked internally) | ✅ Operational |
| `activate_auto_trade_subscription()` | Activate $19 subscription | `service_role` only | ✅ Operational |
| `auto_trade_charge_signal()` | Charge 5 credits for signal | `service_role` only | ✅ Operational |
| `auto_trade_refund_signal()` | Refund signal credits | `service_role` only | ✅ Operational |
| `auto_trade_open_position()` | Record opened position | `service_role` only | ✅ Operational |
| `auto_trade_close_position()` | Close position + P&L + fee | `service_role` only | ✅ Operational |
| `save_binance_api_key()` | Store encrypted Binance key | `service_role` only | ✅ Operational |
| `get_auto_trade_status()` | Read auto-trade status | `authenticated` | ✅ Operational |

---

## 4. PAYMENT SECURITY

### Dodo Payments

| Control | Implementation | Status |
|---------|---------------|--------|
| Webhook signature | HMAC-SHA256 with `webhook-id`, `webhook-timestamp`, `webhook-signature` headers | ✅ Operational |
| Raw body verification | Body read before `JSON.parse` | ✅ Operational |
| Constant-time comparison | Signature compared securely | ✅ Operational |
| Timestamp tolerance | 300-second max age | ✅ Operational |
| Idempotency | `ON CONFLICT (payment_id) DO NOTHING` | ✅ Operational |
| Amount source | `metadata.amount_usd` (not `total_amount`) — tax excluded | ✅ Operational |
| Minimum amount | `$2.00` enforced in RPC | ✅ Operational |
| Currency validation | USD only | ✅ Operational |
| Service-role only | `dodo_topup()` executable by `service_role` only | ✅ Operational |

### NOWPayments

| Control | Implementation | Status |
|---------|---------------|--------|
| Webhook signature | HMAC-SHA512 IPN verification | ✅ Operational |
| Payment status | Only `finished` processed | ✅ Operational |
| Minimum amount | `$19` for subscription; `$2.00` for top-up | ✅ Operational |
| Idempotency | `ON CONFLICT (order_id) DO NOTHING` | ✅ Operational |
| Service-role only | `credit_topup()` executable by `service_role` only | ✅ Operational |

### Auto-trade subscription

| Control | Implementation | Status |
|---------|---------------|--------|
| Role check | `request_role()` must be `service_role` | ✅ Operational |
| Idempotency | `UNIQUE payment_id` | ✅ Operational |
| Amount validation | `$19.00` minimum, `$100,000` maximum | ✅ Operational |
| Access condition | `has_auto_trade_access = true AND subscription_expires_at > now()` | ✅ Operational |

---

## 5. CREDIT LEDGER SECURITY

### Ledger integrity controls

| Control | Implementation | Status |
|---------|---------------|--------|
| Atomic transactions | Credit deduction + ledger write in same DB transaction | ✅ Operational |
| Row locking | `FOR UPDATE` on treasury rows before mutation | ✅ Operational |
| Insufficient balance rejection | `v_balance <= 0` → exception | ✅ Operational |
| Immutable history | `ledger` table append-only; no UPDATE on ledger rows | ✅ Operational |
| No client-trusted values | Frontend never sends balance/amount to be trusted | ✅ Operational |
| Server-side authorization | All mutations via `SECURITY DEFINER` RPCs | ✅ Operational |
| Concurrent request safety | Row-level locks prevent overspending | ✅ Operational |
| Transaction reference | Every ledger row has `type`, `description`, `wallet`, `amount` | ✅ Operational |
| Credit categories | `welcome_bonus`, `topup`, `topup_dodo_usd`, `transfer_in`, `transfer_out`, `ai_chat`, `adjustment`, `affiliate_tier1..4`, `affiliate_cash_commission` | ✅ Operational |

### Admin credit adjustments

| Control | Implementation | Status |
|---------|---------------|--------|
| Role check | `public.is_admin()` verified inside RPC | ✅ Operational |
| Amount validation | Positive, max 2 decimals, max $1,000,000 | ✅ Operational |
| Reason validation | 3–500 characters | ✅ Operational |
| Audit trail | `admin_audit_log` append-only, SHA-256 chained, records actor/target/before/after/reason | ✅ Operational |
| Balance before/after | Recorded in audit log | ✅ Operational |

---

## 6. API KEY & SECRET MANAGEMENT

### Secrets never in frontend

| Secret | Location | Status |
|--------|----------|--------|
| `VITE_SUPABASE_URL` | Build-time env only | ✅ Not in code |
| `VITE_SUPABASE_ANON_KEY` | Build-time env only (public key) | ✅ Not in code |
| `DEEPSEEK_API_KEY` | Worker-groq secret (Cloudflare) | ✅ Not in frontend |
| `DODO_API_KEY` | Cloudflare Pages secret | ✅ Not in frontend |
| `DODO_WEBHOOK_SECRET` | Cloudflare Pages secret | ✅ Not in frontend |
| `NOWPAYMENTS_API_KEY` | Worker-payments secret | ✅ Not in frontend |
| `NOWPAYMENTS_IPN_SECRET` | Worker-payments secret | ✅ Not in frontend |
| `SUPABASE_SERVICE_ROLE_KEY` | Server-side only | ✅ Not in frontend |
| Binance API keys | AES-256-GCM encrypted in DB; ciphertext only | ✅ Not in plaintext |

### Binance API key encryption

| Control | Implementation | Status |
|---------|---------------|--------|
| Encryption | AES-256-GCM via WebCrypto in worker | ✅ Operational |
| Storage | Ciphertext + IV in `binance_api_keys` table | ✅ Operational |
| No plaintext | DB never sees API key in plaintext | ✅ Operational |
| Fingerprint | SHA-256(apiKey) stored for audit only | ✅ Operational |
| Permission check | Withdrawal/Internal Transfer permissions rejected | ✅ Operational |
| Security log | `auto_trade_security_log` records key save/revoke/use | ✅ Operational |

---

## 7. DATA PRIVACY & MINIMIZATION

### Data not collected

| Data type | Collected? | Notes |
|-----------|-----------|-------|
| AI prompt content | No | Worker-groq does not log prompts |
| User email in analytics | No | Analytics use UUIDs only |
| Payment card details | No | Processed by Dodo/NOWPayments; not stored |
| Binance API secrets | No | Encrypted; ciphertext only |
| User IP addresses | Not logged in analytics | Cloudflare handles infrastructure |

### Data minimization principles applied

| Principle | Application |
|-----------|-------------|
| Collect minimum necessary | Only payment metadata and credit amounts stored |
| No PII in analytics | Event taxonomy excludes emails, names, prompt content |
| Pseudonymous IDs | `user_id` is UUID |
| Financial amounts from trusted source | Only server-side payment/ledger records |

### Gaps

| Gap | Severity | Notes |
|-----|----------|-------|
| No account deletion flow | Low | No self-serve data deletion |
| No data retention policy | Low | Not documented |
| No explicit consent capture | Medium | Cookie/consent banner not implemented |
| No data export portability | Low | No user data export feature |

---

## 8. ADMIN ACCESS CONTROLS

### Admin API (Hermes)

| Endpoint | Auth | Role check | Status |
|----------|------|------------|--------|
| `GET /api/admin/users?email=` | Supabase JWT | `profiles.role = 'admin'` (DB-verified) | ✅ Operational |
| `POST /api/admin/add-credits` | Supabase JWT | `profiles.role = 'admin'` (DB-verified) | ✅ Operational |
| `GET /api/admin/users/:id/transactions` | Supabase JWT | `profiles.role = 'admin'` (DB-verified) | ✅ Operational |

### Admin security notes

| Control | Status | Notes |
|---------|--------|-------|
| No `service_role` key in Pages Function | ✅ | Uses user JWT + `is_admin()` RPC |
| No SQL string building | ✅ | Parameterized RPC calls |
| Wallet restricted to `vant_reserve` | ✅ | No free wallet selection |
| Audit trail append-only | ✅ | SHA-256 chained |
| Fail-closed on role check failure | ✅ | Returns error, not access |
| Rate limiting | ❌ | Not implemented; Cloudflare WAF recommended |
| MFA for admin | ❌ | Not enforced; recommended for production |

---

## 9. CORS & NETWORK SECURITY

### Allowed origins

| Origin | Purpose | Status |
|--------|---------|--------|
| `https://blackvant.space` | Production frontend | ✅ |
| `https://www.blackvant.space` | Production frontend (www) | ✅ |
| `http://localhost:5173` | Local development | ✅ |
| `http://127.0.0.1:5173` | Local development | ✅ |

### Worker-groq CORS

| Control | Implementation | Status |
|---------|---------------|--------|
| Origin validation | `ALLOWED_ORIGINS` set | ✅ Operational |
| Methods restricted | `POST, OPTIONS` | ✅ Operational |
| Headers restricted | `Content-Type, Authorization` | ✅ Operational |
| Cache control | `no-store` on all responses | ✅ Operational |
| `X-Content-Type-Options: nosniff` | Set on all responses | ✅ Operational |

### Admin API CORS

| Control | Implementation | Status |
|---------|---------------|--------|
| Origin restriction | blackvant.space, www.blackvant.space, localhost:5173 | ✅ Operational |
| Cache control | `no-store` | ✅ Operational |
| `X-Content-Type-Options: nosniff` | Set | ✅ Operational |

---

## 10. FINANCIAL COMPLIANCE

### Disclaimers (present on all relevant pages)

| Disclaimer | Location | Status |
|------------|----------|--------|
| Not financial advice | All public pages, AI features | ✅ Operational |
| Trading involves risk of loss | All public pages, AI features | ✅ Operational |
| Past performance not guarantee | Alpha Vault, auto-trade | ✅ Operational |
| Simulated results ≠ actual performance | Alpha Vault simulation | ✅ Operational |
| Data may be delayed | Data Sources page | ✅ Operational |
| AI outputs probabilistic | Neural Market Engine page | ✅ Operational |

### Not financial advice statement

BLACKVANT provides market intelligence software and educational content, not investment advice. Nothing on the site is an offer to buy or sell any asset.

### Regulatory note

Payment processing and money transmission activities require professional legal review for relevant operating jurisdictions. This report does not constitute legal advice.

---

## 11. SECURITY GAPS & RECOMMENDATIONS

### High priority

| Gap | Description | Recommendation |
|-----|-------------|----------------|
| Refund/chargeback handler | No webhook handler for payment disputes | Add Dodo/NOWPayments refund webhook handlers |
| Rate limiting on admin endpoints | No rate limiting on `/api/admin/*` | Add Cloudflare WAF rate limit |
| MFA for admin accounts | No MFA enforcement | Require TOTP for admin role |

### Medium priority

| Gap | Description | Recommendation |
|-----|-------------|----------------|
| Account deletion flow | No self-serve deletion | Implement account deletion with data anonymization |
| Data retention policy | Not documented | Document retention schedule for ledger, payments, audit logs |
| Consent capture | No cookie/consent banner | Implement consent management for analytics |
| Data export portability | No user data export | Implement data export (GDPR-style) |

### Low priority

| Gap | Description | Recommendation |
|-----|-------------|----------------|
| Security headers audit | Verify all security headers present | Add `Content-Security-Policy`, `Strict-Transport-Security` |
| Dependency vulnerability scan | Not run in audit | Run `npm audit` regularly |

---

## 12. PRESERVATION CHECKLIST

| Control | Status |
|---------|--------|
| Supabase Auth preserved | ✅ Verified |
| DB schema preserved | ✅ Verified |
| RLS policies preserved | ✅ Verified |
| SECURITY DEFINER RPCs preserved | ✅ Verified |
| Payment webhook validation preserved | ✅ Verified |
| Credit ledger integrity preserved | ✅ Verified |
| Admin access controls preserved | ✅ Verified |
| No keys/secrets exposed | ✅ Verified |
| No new vulnerabilities introduced | ✅ Verified |

---

**End of report.** No production systems were modified. No new security vulnerabilities were identified or introduced.
