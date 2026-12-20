# PHASE3_CONTENT_AUDIT.md

BLACKVANT — Phase 3 Content Audit
Date: 2026-12-20
Domain: https://blackvant.space

---

## 1. EXISTING PUBLIC CONTENT INVENTORY

### Core pages

| Page | Purpose | Word Count (approx) | Last Updated | Risk Disclaimer |
|---|---|---|---|---|
| `/` | Product-first homepage | ~600 | Phase 2 | Yes (footer) |
| `/platform` | Product detail page | ~900 | Phase 2 | Yes |
| `/about` | Company/mission page | ~700 | Phase 2 | Yes |
| `/affiliate` | Affiliate programme | ~500 | Phase 2 | Yes (in component) |
| `/privacy` | Privacy policy | ~400 | 19 Oct 2026 | Yes |
| `/terms` | Terms of service | ~500 | 19 Oct 2026 | Yes |
| `/research` | Editorial hub (The Daily Signal) | ~400 | Dynamic | Yes (in posts) |

### Blog articles (7)

| Slug | Date | Category | Type | Word Count | Sources | Risk Disclaimer |
|---|---|---|---|---|---|---|
| 2026-10-19-bitcoin-dominance-rotation | 2026-10-19 | Crypto / Market Structure | Educational | ~900 | No | Yes |
| 2026-10-20-central-bank-calendar-playbook | 2026-10-20 | Macro / Education | Educational | ~1,100 | No | Yes |
| 2026-10-21-position-sizing-volatile-markets | 2026-10-21 | Risk / Education | Educational | ~1,000 | No | Yes |
| 2026-10-22-gold-real-yields-dollar-framework | 2026-10-22 | Precious Metals / Macro | Educational | ~900 | No | Yes |
| 2026-10-23-bitcoin-etf-flows-explained | 2026-10-23 | Crypto / ETF / Education | Educational | ~950 | No | Yes |
| 2026-10-24-btc-gold-analysis | 2026-10-24 | Market Snapshot | News | ~600 | No | Yes |
| 2026-10-24-news-gold-slips-below-4-000 | 2026-10-24 | Market News | News | ~400 | 3 (FXStreet, CoinDesk, Cointelegraph) | No |

---

## 2. CONTENT QUALITY ASSESSMENT

### Strengths

- All educational articles separate observation from interpretation
- All educational articles end with "The Bottom Line" summary
- Risk disclaimers present on 6 of 7 articles
- Sources cited on news article (2026-10-24-news...)
- Original analysis, not rewritten third-party content
- Publication dates and reading times included
- Author attribution (BlackVant Research) on most posts

### Weaknesses

| Issue | Articles Affected | Severity |
|---|---|---|
| No author credentials or individual authorship | All 7 | Medium |
| No `keyTakeaways` frontmatter | 5 of 7 | Low |
| No `sources` frontmatter | 6 of 7 | Medium |
| Promotional CTA in article body | 2026-10-24-news... | High |
| Missing `author` frontmatter | 2026-10-24-news... | Medium |
| `source: daily_post.txt` field not in schema | 2026-10-24-btc-gold-analysis | Low |
| No `dateModified` separate from `datePublished` | All 7 | Low |
| No structured FAQ within articles | All 7 | Low |
| Content is 2+ months old (Oct 2026) | All 7 | Medium (freshness) |

### Content quality issues by article

**2026-10-24-news-gold-slips-below-4-000-bitcoin-tests-81k-as-oil-su:**
- Contains promotional text: "Analyze 42 markets with AI at blackvant.space" in body
- No `author` frontmatter
- No risk disclaimer at end
- Sources listed but no `sources` frontmatter parsed (format may not match)

**2026-10-24-btc-gold-analysis:**
- Contains promotional CTA: "For more market snapshots... join us at blackvant.space"
- `source: daily_post.txt` not a valid frontmatter field in `BlogPostMeta` type
- Describes specific prices ($81,532, $3,997.95) without retrieval timestamp

---

## 3. CONTENT PILLAR MAPPING (existing articles)

### Pillar A: Cryptocurrency Intelligence

| Article | Fit | Gap |
|---|---|---|
| 2026-10-19-bitcoin-dominance-rotation | Strong | — |
| 2026-10-23-bitcoin-etf-flows-explained | Strong | — |
| 2026-10-24-btc-gold-analysis | Partial (BTC + gold) | — |

**Missing:** Ethereum analysis, on-chain analytics, crypto liquidity, altcoin market structure

### Pillar B: Precious Metals Intelligence

| Article | Fit | Gap |
|---|---|---|
| 2026-10-22-gold-real-yields-dollar-framework | Strong | — |
| 2026-10-24-btc-gold-analysis | Partial | — |
| 2026-10-24-news-gold-slips... | Strong | — |

**Missing:** Silver analysis, XAU/USD deep dives, central bank gold demand

### Pillar C: Global Macro Intelligence

| Article | Fit | Gap |
|---|---|---|
| 2026-10-20-central-bank-calendar-playbook | Strong | — |
| 2026-10-22-gold-real-yields-dollar-framework | Partial | — |

**Missing:** Federal Reserve deep dives, inflation analysis, US dollar index, oil/commodities, economic indicators

### Pillar D: Trading and Risk Research

| Article | Fit | Gap |
|---|---|---|
| 2026-10-21-position-sizing-volatile-markets | Strong | — |

**Missing:** Portfolio risk, trading psychology, technical analysis, market scenarios, volatility

### Pillar E: AI Financial Technology

| Article | Fit | Gap |
|---|---|---|
| (none) | — | **All** |

**Missing:** AI market analysis explained, Neural Market Engine methodology, quantitative finance, explainable AI

---

## 4. CONTENT GAPS (vs proposed architecture)

| Proposed Page | Exists | Priority | Reason |
|---|---|---|---|
| `/knowledge` | No | High | GEO knowledge centre — direct answers |
| `/editorial-policy` | No | High | E-E-A-T trust, AI usage disclosure |
| `/methodology/neural-market-engine` | No | High | Explain AI methodology |
| `/methodology/data-sources` | No | Medium | Data source transparency |
| `/education` | No | Medium | Educational hub |
| `/education/risk-management` | No | Medium | Position sizing hub |
| `/education/gold-analysis` | No | Medium | Gold education hub |
| `/education/bitcoin` | No | Medium | Bitcoin education hub |
| `/markets/crypto` | No | Medium | Crypto market hub |
| `/markets/gold` | No | Medium | Gold market hub |
| `/markets/bitcoin` | No | Low | Bitcoin-specific page |
| `/markets/ethereum` | No | Low | Ethereum-specific page |
| `/authors/blackvant-research` | No | Medium | Author expertise page |
| `/faq` | No | Low | FAQ for GEO |
| `/contact` | No | Low | Contact page |
| `/pricing` | No | Low | Pricing/credits page |

---

## 5. DUPLICATE / COMPETING CONTENT

None detected. Each article addresses a distinct topic. No two articles target the same search intent.

**Potential overlap (monitor):**
- `2026-10-24-btc-gold-analysis` and `2026-10-24-news-gold-slips...` both cover BTC/gold on same date — one is educational snapshot, one is news. Acceptable but monitor for cannibalization.

---

## 6. FRESHNESS & MAINTENANCE

- All articles dated October 2026 (2+ months old as of Dec 2026)
- No `dateModified` field — cannot distinguish updated vs original
- No content refresh schedule documented
- No broken link checking in place
- No outdated data identification process

---

## 7. AUTHORSHIP & E-E-A-T

### Current state

- Single author: "BlackVant Research" (organization, not person)
- No individual author pages
- No author credentials, qualifications, or experience statements
- No editorial review process documented
- No AI usage disclosure (articles may be AI-assisted but not disclosed)
- No corrections policy
- No update policy

### Required for E-E-A-T

- `/editorial-policy` page with mission, standards, AI disclosure
- Author pages for genuine contributors
- Clear distinction between AI-generated and human-researched content
- Data source citations with timestamps
- Corrections and update policy

---

## 8. CONTENT FORMAT ANALYSIS

### Educational articles (5 of 7)

**Structure:**
1. H1 title
2. H2 section headers
3. Body paragraphs
4. Bullet lists
5. "The Bottom Line" conclusion
6. Risk disclaimer

**Missing:**
- Executive summary at top
- Data timestamp
- Market data source attribution
- `keyTakeaways` box
- Author byline with credentials
- Related articles links

### News articles (2 of 7)

**Structure:**
1. H1 title (one post duplicates H1 in body)
2. Body paragraph(s)
3. Sources list (one post)
4. Promotional CTA (one post)

**Missing:**
- Executive summary
- Data timestamp and source
- Risk disclaimer
- Author attribution
- Structured data consistency

---

## 9. RECOMMENDATIONS (content-focused, pre-implementation)

1. **Fix promotional content in articles** — remove CTAs from article bodies (2026-10-24-news..., 2026-10-24-btc-gold-analysis)
2. **Add author field to all posts** — ensure consistent `BlackVant Research` or individual names
3. **Add `keyTakeaways` and `sources` frontmatter** — improves GEO citability
4. **Create `/editorial-policy`** — E-E-A-T trust page
5. **Create `/knowledge`** — GEO direct-answer hub
6. **Create pillar pages** — one per content pillar (crypto, metals, macro, risk, AI fintech)
7. **Add content refresh process** — identify outdated articles, add update dates
8. **Create content templates** — standardized structure for future articles
