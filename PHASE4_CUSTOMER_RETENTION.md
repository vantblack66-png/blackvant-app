# PHASE4_CUSTOMER_RETENTION.md

BLACKVANT — Phase 4 Customer Retention
Date: 2026-12-20
Project: market-ai-dashboard (blackvant.space)
Branch: phase-4-growth-monetization
Status: Framework definition only — no production changes

---

## 1. EXECUTIVE SUMMARY

Retention at BLACKVANT must be built around recurring product value — users return because the AI market intelligence delivers genuine insight, not because of artificial engagement tactics. This document defines the retention lifecycle, eligible features, metrics, and boundaries. No production systems were modified.

---

## 2. RETENTION LIFECYCLE FRAMEWORK

### User states

| State | Definition | Entry criteria | Exit criteria |
|-------|-----------|----------------|---------------|
| New User | Registered, not yet activated | Account created | First successful AI analysis |
| Activated User | Completed first AI analysis | `first_analysis_completed` event | 7 days without return |
| Active User | Repeat usage within 30 days | ≥2 analyses or ≥1 top-up in 30 days | 30 days without return |
| Low-Activity User | Registered but inactive | 7+ days without analysis | Return with analysis |
| Returning User | Previously active, came back | Analysis after inactivity period | 30 days without return |

### Lifecycle actions by state

| State | Goal | Actions | Boundaries |
|-------|------|---------|------------|
| New User | Reach first activation | Welcome screen, market interest selection, first AI analysis walkthrough, credit explanation | No mandatory questionnaires; all steps skippable |
| Activated User | Discover relevant features | Dashboard orientation, watchlist introduction, Radar AI alerts, saved analysis access | No fear-based messaging; no artificial urgency |
| Active User | Sustain recurring value | Daily briefings, market updates, analysis history, relevant research recommendations | No excessive notifications; respect preferences |
| Low-Activity User | Re-engage with value | Show new research, market summaries, credit balance reminder, unused credit notice | No spam; respect unsubscribe; no fear of missing out |
| Returning User | Re-establish habit | Restore previous watchlist, show analysis history, surface relevant new briefings | No re-onboarding; respect existing preferences |

---

## 3. ELIGIBLE RETENTION FEATURES

Only features with real implementation and reliable data should be activated.

| Feature | Implementation status | Data reliability | Activate? |
|---------|----------------------|-----------------|-----------|
| Daily market briefings (blog) | Operational | 7 articles published | Yes |
| Saved watchlist | Operational | `Sidebar.tsx`, `WatchlistItem` | Yes |
| Market alerts (Radar AI) | Operational | `RadarPanel.tsx`, pattern scanning | Yes |
| Analysis history | Partially implemented | Ledger stores `ai_chat`; no UI history view | No (UI missing) |
| Weekly market summaries | Not implemented | No automated digest | No |
| Market condition alerts (price movements) | Not implemented | No push/email infrastructure | No |
| Notification preferences | Not implemented | No settings UI | No |
| Re-engagement emails | Not implemented | No email infrastructure | No |
| Credit balance reminders | Not implemented | No in-app balance reminders | No |
| Saved analysis history | Not implemented | No UI to view past AI analyses | No |

---

## 4. RETENTION METRICS

| Metric | Definition | Formula | Currently measurable? |
|--------|-----------|---------|----------------------|
| Day 1 retention | % of new users returning within 1 day | Users with activity on day 1 / new users | No (no activity events) |
| Day 7 retention | % of new users returning within 7 days | Users with activity on day 7 / new users | No |
| Day 30 retention | % of new users returning within 30 days | Users with activity on day 30 / new users | No |
| Repeat analysis rate | % of activated users completing ≥2 analyses | Users with ≥2 `ai_chat` deductions / activated users | Partially (ledger exists; no aggregation) |
| Repeat purchase rate | % of paying users with ≥2 top-ups | Users with ≥2 successful payments / paying users | Partially (tables exist; no aggregation) |
| Churn rate | % of active users not returning in 30 days | Users inactive 30+ days / active users | No |
| Credit balance carry-forward | % of users with unused credits | Users with `core_node > 0` / total users | Partially (balance queryable) |

---

## 5. RETENTION BOUNDARIES (what we will NOT do)

| Practice | Reason |
|----------|--------|
| Fear-based messages ("You'll miss out on market moves") | Undermines trust; not aligned with "Signal. Intelligence. Risk. Execution." philosophy |
| Artificial urgency ("Limited time offer") | Manipulative; not product-led |
| Misleading trading opportunities | Could imply financial returns; violates disclaimer principles |
| Excessive notifications | Respect user attention and unsubscribe preferences |
| Gamification of trading | Trading is not a game; avoid encouraging over-trading |
| Implied financial returns | BLACKVANT is market intelligence, not investment advice |
| Selling user data | Data minimization principle; no PII in analytics |
| Auto-renewal subscriptions without clear consent | Credit model is pay-as-you-go; no hidden recurring charges |

---

## 6. ENGAGEMENT PRINCIPLES

1. **Value-first:** Users return because the analysis is useful, not because of reminders.
2. **Transparency:** Credit costs, data limitations, and risk disclaimers are always visible.
3. **User control:** Users choose which markets to follow, when to top up, and whether to receive notifications.
4. **No dark patterns:** No false scarcity, no fake social proof, no implied gains.
5. **Privacy-respecting:** No tracking of AI prompt content; no PII in analytics.

---

## 7. IMPLEMENTATION ROADMAP (retention-specific)

### Phase 4A — Foundation (no DB changes)

1. **Instrument retention events** (see PHASE4_EVENT_TAXONOMY.md)
   - `repeat_analysis_completed`
   - User return visits (page view with session)
   - Credit balance checks

2. **Credit balance visibility** — show balance in dashboard header and AI panel
3. **Unused credit notice** — gentle reminder when credits remain unused for 14+ days (in-app only, no email)

### Phase 4B — UI improvements (no DB changes)

1. **Analysis history UI** — view past AI analyses from ledger (`ai_chat` type)
2. **Watchlist management** — add/remove markets from sidebar (already partially implemented)
3. **Market interest persistence** — remember user's preferred assets (localStorage)

### Phase 4C — Analytics (requires event pipeline)

1. **Day 1/7/30 retention cohorts** — requires signup + activity timestamps
2. **Repeat purchase analysis** — requires payment events by user
3. **Churn identification** — flag users inactive 30+ days for re-engagement

---

## 8. NOTIFICATION POLICY

| Channel | Status | Opt-in required? | Frequency limit |
|---------|--------|-----------------|-----------------|
| In-app alerts (Radar AI) | Operational | Yes (user configures alerts) | User-controlled |
| Email notifications | Not implemented | Yes (double opt-in) | Max 1/week |
| Push notifications | Not implemented | Yes | Max 2/day |
| SMS | Not implemented | N/A | Not planned |

All notifications must include:
- Clear unsubscribe option
- Value proposition (why this matters to the user)
- No fear-based language
- No implied financial returns

---

## 9. PRESERVATION CHECKLIST

| Rule | Status |
|------|--------|
| Preserve existing user accounts | Verified |
| Preserve existing credit balances | Verified |
| Preserve existing watchlist data | Verified |
| Preserve existing Radar AI alerts | Verified |
| No fabricated engagement metrics | Verified |
| No fear-based retention tactics | Verified |
| Respect privacy policy | Verified |
| No PII in retention analytics | Verified |

---

**End of document.** No source files were modified.
