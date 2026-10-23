# Changelog

Semua perubahan penting projek ini didokumentasikan dalam fail ini.
Format berdasarkan [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

### Fixed — K1/K2/K3: Kritikal kewangan (pra-marketing)
- **K1 `bot_stop`** — harga exit daripada klien tidak lagi boleh mencetak kredit.
  P&L positif dihadkan oleh `profiles.simulation_profit_credited` (500 kredit
  seumur hidup), kerugian dikenakan penuh (maksimum modal), dan setiap settlement
  direkod dalam `bot_settlements` (unik `user_id + bot_started_at`) supaya modal
  tidak dipulangkan dua kali. Jumlah baris ledger = perubahan treasury.
- **K2 Affiliate Dodo** — webhook Dodo kini memanggil
  `apply_affiliate_rewards_provider('dodo', ...)` selepas `dodo_topup`, jadi
  10% / 3% / 2% / 1% dibayar ke `settlement_vault` dan `profiles.has_topped_up`
  ditetapkan. Logik dikongsi melalui `apply_affiliate_rewards_core`;
  `apply_affiliate_rewards` (NOWPayments) kekal tanpa perubahan signature.
- **K3 Alpha Vault** — `treasury_transfer` menolak semua pindahan keluar dari
  `alpha_vault` (`transfer_not_allowed`, 42501 → HTTP 403). Hanya VANT Reserve
  boleh menjadi sumber: `vant_reserve → core_node|alpha_vault`.
- Ujian baharu: `phase19_bot_stop_hardening` (26), `phase20_affiliate_provider` (27),
  `phase21_vault_transfer_block` (25); suite Dodo +4 kes webhook.

### Security — Alpha Vault Outflow Disabled
- **Transfer form** — selecting `Alpha Vault` as the source no longer offers
  `VANT Reserve` (or any target); the amount and submit controls stay disabled.
- **Quick action** — removed the “Withdraw to VANT Reserve” button from the
  Alpha Vault card; replaced with a lock notice.
- **Hook guard** — `useTreasury` no longer maps `alpha_vault → vant_reserve` to
  an RPC, removing the frontend call path entirely.
- **Copy** — form note now states: “Credits in Alpha Vault cannot be converted
  back to USD or VANT Reserve.”
- **Backend follow-up** — selesai: `20261023120000_block_vault_to_reserve.sql`
  menolak `alpha_vault → vant_reserve` dan `alpha_vault → core_node` dengan
  `transfer_not_allowed` (errcode 42501 → HTTP 403).

### Changed — Affiliate Modal Institutional Redesign
- **Tier list** — replaced bulky pyramid cards with a vertical, divider-based
  list; removed per-tier dark panels and gold glow.
- **Icons** — swapped `Swords`/`Shield` for minimalist `User`, `Users`, `Gem`
  and `Crown` at `strokeWidth={1.5}`.
- **Typography** — cash rate is now the row's primary figure (mono, gold, 20px)
  with AI credits as a small line beneath.
- **Status** — large "LOCKED" buttons removed; a small lock icon and concise
  requirement text sit beside the tier name.
- **Progress** — requirement bars reduced to `h-1` hairlines without glow.
- **Modal chrome** — removed radial gold glows, converted stat/reward blocks to
  quiet bordered rows, and widened row padding for a calmer bank-dashboard feel.

### Fixed — Affiliate Copy Aligns With Backend
- **Signup bonus** — removed the obsolete “+10 credits on sign-up” copy; affiliate
  rewards are paid only when a downline makes a Top-Up.
- **Cash commission** — changed the flat “$5” wording to **10% cash commission**
  on every top-up.
- **4-tier rates** — confirmed Tier 1 10%, Tier 2 3%, Tier 3 2%, Tier 4 1%
  across the Affiliate modal, landing page and all translations.

### Changed — Radar Toast Fatigue Fix
- **Had 3 Toast** — maksimum 3 pop-up serentak; toast paling lama dibuang (FIFO).
- **Batching** — lebih 3 alert baharu dalam tetingkap 5 saat dipaparkan sebagai
  satu toast ringkasan boleh klik yang membuka tab Radar.
- **Auto-dismiss** — dipendekkan daripada 6s kepada 3.5s.
- **Mute** — butang `Bell`/`BellOff` dalam panel Radar; tetapan disimpan dalam
  `localStorage` melalui `radar-storage`. Badge tab Radar tetap dikemas kini.

### Changed — Chat UI/UX Upgrade
- **Markdown** — jawapan AI kini render bold, italic, kod, senarai, tajuk dan
  pautan melalui `MessageMarkdown` (tanpa `dangerouslySetInnerHTML`).
- **AI Terminal** — butang `Maximize2` membuka modal 90% skrin (100% pada
  mobile) dengan latar `#07070A/95` + `backdrop-blur`, header logo, kredit dan
  butang tutup `X` (Escape/klik luar juga berfungsi).
- **Tipografi** — teks mesej `16px` dengan `leading-relaxed`, bubble lapang
  (`px-5 py-4` dalam modal), kandungan `max-w-4xl` di tengah.
- **Input** — `min-h-[60px]` dalam modal, auto-resize sehingga 200px, butang
  hantar Gold 60px.
- **State** — sejarah chat kekal sama antara panel kecil dan skrin penuh.
- **Terjemahan** — label expand/close/terminal dalam EN, ID, ES, ZH.

### Added — TONUSD & GBPJPY (42 Pasaran)
- **TONUSD (kripto)** — Binance Spot `TONUSDT`; muncul dalam watchlist, heatmap,
  ticker, Alpha Vault simulasi dan Real Trading.
- **GBPJPY (Forex)** — Twelve Data `GBP/JPY`; hanya untuk Alpha Vault simulasi.
  Real Trading menyembunyikannya kerana Binance Spot tiada pasangan FX.
- **DB** — migrasi `20261022130000_active_bots_asset_tonusd_gbpjpy.sql`;
  `active_bots.asset` kini menerima 42 pasaran. Ujian PGlite 42/42 aset.
- **UI** — ikon TON biru dan bendera UK+Jepun; terjemahan dalam 4 bahasa.
- **Worker** — `TONUSD→TONUSDT`; `GBPJPY` ditolak dengan `422 forex_not_tradeable`
  sebelum caj kredit/order. Proxy Forex membenarkan 8 pasangan.

### Added — 7 Pasangan Forex Major (Twelve Data)
- **Data Forex** — `EURUSD`, `GBPUSD`, `USDJPY`, `AUDUSD`, `USDCAD`, `USDCHF`,
  `NZDUSD` melalui `src/services/twelveDataService.ts` (OHLC + harga live).
  Output ditukar kepada `Candle` yang sama seperti Binance (saat Unix, menaik).
- **Proxy server-side** — `functions/api/forex/[[path]].js` (production) dan
  Vite dev proxy; `TWELVE_DATA_API_KEY` tidak pernah masuk bundle browser.
  Allowlist simbol/interval + penjadual kredit (8/minit, cache) elak 429.
- **DB** — migrasi `20261022120000_active_bots_asset_forex7.sql`; `active_bots.asset`
  kini menerima 40 pasaran (33 sedia ada + 7 Forex). Ujian PGlite 17/17.
- **UI** — 7 pasangan dalam watchlist/heatmap/ticker, `useForexData` (bootstrap
  candle + poll harga), harga Forex 5 digit (3 untuk JPY), Alpha Vault boleh
  mulakan bot simulasi pada Forex.
- **Real Auto-Trade** — worker menolak Forex dengan `422 forex_not_tradeable`
  **sebelum** caj kredit atau order Binance. Ujian worker 31/31.
- **Nota deploy** — apply migrasi ke production dan set `TWELVE_DATA_API_KEY`
  pada Cloudflare Pages sebelum deploy. Rujuk [`FOREX.md`](FOREX.md).

### Added — PEPEUSD & Profit Split 70/30
- **PEPEUSD (pasaran ke-33)** — migrasi `20261020260000_active_bots_asset_pepe.sql`
  menambah PEPEUSD pada `active_bots.asset`; constraint kini menerima 33 aset
  (21 kripto + 12 logam/tenaga/forex/indeks). Worker memetakan `PEPEUSD→PEPEUSDT`.
- **Profit split 70/30** — `auto_trade_close_position` kini mengambil **30%**
  performance fee ke `platform_settlement_vault` dan mengkredit **70%** trader
  share ke `treasury.settlement_vault` + ledger `auto_trade_profit`.
  `fee_rate` lalai 0.3000; `trader_share_usd` disimpan pada posisi.
- **P&L rugi / fee tidak lengkap** — fee dan trader share kekal 0; tiada kredit
  treasury. Double-close tidak mengkredit dua kali.
- **Ujian** — phase13 94/94, worker 29/29, `test:db` 540/540. Disahkan live:
  posisi $100 untung → platform $30, trader $70.
- **Nota** — profit sebenar kekal di Binance (NO WITHDRAW); kredit
  `settlement_vault` ialah rekod dalaman dan memerlukan rekonsiliasi.

### Added — 12 Kripto Baharu (20 Kripto Keseluruhan)
- **DB `active_bots.asset`** — migrasi `20261020240000_active_bots_asset_crypto20.sql`
  menambah `AVAXUSD`, `DOTUSD`, `TRXUSD`, `LTCUSD`, `BCHUSD`, `NEARUSD`,
  `APTUSD`, `SUIUSD`, `ARBUSD`, `OPUSD`, `ATOMUSD`, `INJUSD`, dan memulihkan
  aset platform yang hilang (`XAUUSD`, `XAGUSD`, `SOLUSD`, `BNBUSD`, `XRPUSD`,
  `ADAUSD`, `DOGEUSD`, `LINKUSD`). Constraint kini menerima 32 aset platform
  (20 kripto + 12 logam/tenaga/forex/indeks).
- **Alpha Vault Real Auto-Trade** — `worker-autotrade` memetakan 12 pasangan
  kripto baharu ke Binance Spot (`AVAXUSDT`, `DOTUSDT`, `TRXUSDT`, `LTCUSDT`,
  `BCHUSDT`, `NEARUSDT`, `APTUSDT`, `SUIUSDT`, `ARBUSDT`, `OPUSDT`, `ATOMUSDT`,
  `INJUSDT`). Semua pasangan disahkan berstatus `TRADING` di Binance.
- **Ujian** — 51 ujian DB baharu (semua 32 aset diterima, aset tidak sah ditolak,
  idempotent); `npm run test:db` kini 520/520.
- **Frontend** — commit `ac30d28` menambah 12 kripto ke `ALL_ASSETS`, `MARKETS`,
  `REAL_TRADING_SYMBOLS`, ikon dan terjemahan; senarai real trading kini 20 kripto.

### Changed — Chat AI migrated to DeepSeek
- **Worker `blackvant-groq`** kini proksi rasmi DeepSeek:
  `https://api.deepseek.com/chat/completions` dengan
  `Authorization: Bearer <DEEPSEEK_API_KEY>`. Tiada header Groq/OpenRouter.
- **Model dikunci di server** kepada `deepseek-chat` (boleh tukar melalui var
  `DEEPSEEK_MODEL`), jadi klien lama yang menghantar nama model Groq tidak
  menyebabkan 400.
- **Kredit kekal di hadapan:** JWT → sahkan body → `deduct_ai_credit()` → DeepSeek.
  Respons 401/403/404 DeepSeek dipetakan kepada `502 upstream_config_error` supaya
  UI tidak menyangka sesi pengguna tamat.
- **Frontend** — model lalai `deepseek-chat`, env `VITE_DEEPSEEK_MODEL`; proxy dev
  `/api/deepseek` (alias `/api/groq` dikekalkan).
- **Ujian live** — 200 dalam 1.3s; streaming token pertama 1.1s; model respons
  `deepseek-flash`; baki kredit berkurang 1 setiap panggilan.
- **Ujian** — `test:worker` 17/17 lulus.

### Added — Admin Transaction History API
- **`GET /api/admin/users/:id/transactions`** — 50 transaksi `public.ledger`
  terkini bagi seorang pengguna, disusun `created_at` menurun. Respons
  `{ userId, count, transactions }`; array kosong jika tiada transaksi.
- **RPC `admin_user_transactions(uuid, integer)`** — `SECURITY DEFINER` dengan
  semakan `public.is_admin()` di DB, had keras 50 baris, dan grant `authenticated`
  sahaja (`anon` ditolak). Indeks `ledger_user_created_idx` digunakan.
- **Kontrak & ujian** — `API_CONTRACT.md` §5 dikemas kini; 26 ujian SQL Fasa 15
  dan 14 ujian HTTP baharu (53 ujian API admin). Disahkan live: admin `200`,
  bukan admin `403`, tanpa token `401`.

### Added — Auto-Trade API Key Endpoint Hardening
- **Gate langganan** — `POST /keys` (alias `POST /connect` dan
  `POST /api/autotrade/connect`) kini menyemak `has_auto_trade_access` **dan**
  `subscription_expires_at > now()` sebelum memanggil Binance atau menyulitkan
  kunci. Tanpa langganan aktif: `403 auto_trade_access_required`.
- **Pertahanan di DB** — migrasi `20261020230000_autotrade_key_subscription_gate.sql`
  mengemas kini `save_binance_api_key` supaya menolak pengguna tanpa langganan
  walaupun RPC dipanggil terus dengan `service_role`.
- **Penyulitan disahkan** — AES-256-GCM, IV rawak 12 bait, tag 128-bit, AAD
  terikat kepada `user_id` + `key_version`; hanya ciphertext/IV disimpan.
  Jadual `binance_api_keys` tiada kolum plaintext dan tiada GRANT kepada
  `anon`/`authenticated`.
- **Binance egress** — `BINANCE_API_BASE` ditukar kepada
  `https://api-gcp.binance.com`; `api.binance.com` memulangkan `403 text/html`
  dari Cloudflare Workers. Kunci palsu kini dipetakan dengan betul kepada
  `422 api_key_invalid` (kod Binance `-2008`).
- **Ujian** — phase13 `82/82`, worker `29/29`; termasuk 403 sebelum Binance,
  ciphertext round-trip, tiada rahsia dalam respons/log, dan gate DB.

### Fixed — Cloudflare Pages routing & stale chunk
- **`_redirects` sahaja untuk SPA fallback** — Cloudflare Pages tidak menyokong
  status 404 dalam `_redirects`; menambah peraturan 404 menyebabkan seluruh fail
  diabaikan dan semua laluan app menjadi 404. Fail kini kembali kepada satu
  peraturan `/* /index.html 200`.
- **Chunk lama tidak lagi menerima HTML 200** — middleware mengesan respons HTML
  200 pada `/assets/*` yang tiada dan menukarnya kepada `404 text/plain` dengan
  `Cache-Control: no-store`. Sebelum ini HTML tersebut di-cache `immutable`
  selama setahun di bawah URL `.js`, punca ralat "stale chunk".
- **API tidak dikenali** — `GET`/`POST` ke `/api/*` yang tiada kini `404 JSON`
  (`no-store`), bukan shell SPA `200`.
- **`/index.html`** — ditambah pada regex fail; Pages memulangkan `308` ke `/`
  dan mengekalkan query string (sebelum ini middleware memulangkan `404`).
- **Query parameter** — `/dashboard?ref=ABC` kini `301` ke `/app?ref=ABC`
  (query tidak lagi hilang); laluan app dengan query kekal `200` melalui
  SPA fallback.
- **Ujian** — 11 ujian middleware baharu: aset hilang, aset sebenar, API tiada,
  API sah, query parameter, dan laluan tidak dikenali.

## [1.26.0] - 2026-10-20

### Added — About BlackVant (`/about`)
- **Halaman awam premium** — hero “About BlackVant” dengan tagline
  “Signal, not noise. The future of AI FinTech.”, tema Vantablack + gold,
  glassmorphism dan animasi fade-in Framer Motion.
- **Mission** — teks di kiri, visual Neural Market Engine di kanan.
- **Technology** — tiga kad: **Neural Market Engine**, **Real-time Data**, dan **Alpha Vault**.
- **Trust & Security** — sorotan platform **independen** dan rekabentuk
  **transparan** yang boleh diaudit, dengan ikon perisai gold.
- **Disclaimer** — penafian bahawa halaman ini bukan nasihat kewangan.
- **i18n** — kandungan English dan Indonesia melalui `t()`; ZH/ES fallback ke EN.
- **Navigasi** — pautan About ditambah pada landing nav/footer, `/about` didaftarkan
  dalam router, middleware Pages dan `sitemap.xml`.

## [1.25.0] - 2026-10-20

### Added — Custom Amount Top-Up
- **Dodo checkout dinamik** — `POST /api/dodo/checkout` menerima `amount` USD
  (minimum $2, tiada had maksimum bisnes). Harga di-override melalui
  `product_cart[].amount` pada produk PWYW; `DODO_PRODUCT_ID` hanya bekas produk.
  Disahkan live: checkout $10,000 memaparkan subtotal $10,000.00, dan webhook
  mengkredit $10,000.00 (bukan total termasuk GST).
- **NOWPayments dinamik** — worker menerima `{ amount }` dan menghantar
  `price_amount: amount` ke NOWPayments. Alias baharu `/api/nowpayments/invoice`
  disokong; `/invoice` lama kekal. Proxy same-origin di
  `https://blackvant.space/api/nowpayments/invoice`. Pakej lama masih berfungsi.
- **Tiada had maksimum** — had $100,000 Dodo/NOWPayments dibuang. Satu-satunya
  had ialah saiz integer sen yang selamat (teknikal), bukan had produk.
- **Frontend service** — `createCustomTopUpInvoice(amount)` dan overload
  `createTopUpInvoice(number)`; UI custom amount sedia untuk Ali.
- **Ujian** — Dodo 21/21 (termasuk $10,000, tiada max, 2 perpuluhan) dan
  payments 14/14 (termasuk $10,000, alias, penolakan $1.99).
- **Dokumentasi** — `NOWPAYMENTS.md` baharu; `DODO_PAYMENTS.md` dikemas kini.

## [1.24.0] - 2026-10-20

### Changed — Treasury USD, Dodo Payments & Minimums
- **VANT Reserve dalam USD** — kolum `treasury.vant_reserve` ditukar daripada integer kepada
  `numeric(20,2)`. Kad VANT Reserve memaparkan baki dolar (`$2.00 USD`) dan nota
  “Deposit funds to use for AI or Auto-Trade.”; kredit hanya dipaparkan pada Core Node dan Alpha Vault.
- **Dodo webhook yang tepat** — `payment.succeeded` mengkreditkan **jumlah asas sebelum cukai/fi**
  (`metadata.amount_usd`, `product_cart`, atau `total_amount - tax`), bukan `total_amount`.
  Cukai/fi direkod dalam `dodo_payments` dan `ledger`; `payment_id` unik menjadikan proses idempotent.
- **NOWPayments dalam USD** — `credit_topup()` menambah `payment_intents.amount_usd` ke
  VANT Reserve (contoh $2.00), bukan 100/500 kredit. Minimum top-up **$2.00**.
- **RPC baharu** — `transfer_reserve_to_core(p_amount USD)`, `transfer_reserve_to_vault(p_amount USD)`,
  `transfer_vault_to_reserve(p_amount kredit)`, dan `dodo_topup(...)` (service_role sahaja).
- **Modal Top-Up dua tab** — **Crypto (NOWPayments)** dan **Card / Apple Pay (Dodo)**.
  Tab Dodo menawarkan pakej **$2 (100 kredit)**, $5 (250), $10 (500), $25 (1,250) dan $50 (2,500),
  dengan $2 dipilih secara lalai.
- **Custom amount** — kad pakej besar digantikan dengan **quick select chips** ($10, $25, $50, $100, $500)
  dan input USD tersuai dengan simbol `$`. Minimum kekal **$2**; jumlah tersuai digunakan untuk
  kedua-dua checkout Crypto dan Card.
- **Disclaimer Dodo** — “Note: Additional taxes and gateway fees will be calculated at checkout.”
  dan nota bahawa VANT Reserve dikreditkan dengan jumlah asas, bukan jumlah termasuk cukai/fi.
- **Checkout Dodo** — butang **Pay with Card** memanggil `POST /api/dodo/checkout` dan mengalihkan
  pengguna ke `checkout_url`; produk PWYW `pdt_0Nq9oGdUowcDpP4XLBmDt` (minimum $2).
- **Had minimum pindahan** — VANT Reserve → Core Node minimum **$5.00 (250 kredit)**;
  VANT Reserve → Alpha Vault minimum **$10.00 (500 kredit)**. Input dalam USD, dengan nota
  “Min: 250 Credits ($5)” dan “Min: 500 Credits ($10)” pada kad VANT Reserve.
- **Toast minimum** — mesej ralat jelas dipaparkan secara automatik apabila jumlah di bawah minimum,
  sebelum butang Pindah ditekan.
- **Ujian** — 35 ujian PGlite Fasa 14 (termasuk 200 kredit ditolak, $2 vs $2.50, idempotency
  NOWPayments/Dodo) + 15 ujian Dodo (signature, amount extraction, tiada rahsia dalam log).
- **Terjemahan** — EN, ID, ZH dan ES dikemas kini untuk semua teks baharu.

## [1.23.0] - 2026-10-20

### Added — Real Auto-Trade Engine (Backend)
- **Migrasi `20261020200000_auto_trade_engine.sql`** — `profiles.has_auto_trade_access`
  + `subscription_expires_at`; jadual langganan, kunci Binance tersulit, signal/charge,
  posisi spot, `platform_settlement_vault` (BlackVant) dan `platform_ledger`.
- **API Worker `worker-autotrade`** — `POST/GET/DELETE /keys`, `GET /status`,
  `POST /positions/:id/close`, `POST /signal` (HMAC), `POST /subscription/activate` (HMAC).
- **Enkripsi AES-256-GCM** — API key + secret disulitkan di Worker dengan IV rawak
  12 bait, tag 128-bit, dan AAD terikat kepada `user_id` + versi kunci. DB hanya
  menyimpan ciphertext/iv; tiada plaintext.
- **Semakan permission Binance** — Read + Spot Trading wajib; Withdraw, Internal
  Transfer dan Universal Transfer ditolak sebelum kunci disimpan.
- **Eksekusi trade** — MARKET order (`quoteOrderQty` untuk BUY, `quantity` untuk
  SELL), `newClientOrderId` deterministik, rekod fill/fee sebenar daripada Binance.
- **Kredit & fee** — potong tepat **5 kredit** Alpha Vault per signal (idempotent),
  refund automatik jika Binance menolak, performance fee **10%** atas P&L bersih
  positif ke `platform_settlement_vault`.
- **Idempotency** — `signal_id`/`payment_id` UNIQUE, refund sekali sahaja, satu
  performance fee per posisi, double-close tidak menggandakan fee.
- **Ujian** — 81 ujian PGlite Fasa 13 + 26 ujian Worker; jumlah backend 407/407
  (DB), 28/28 (API), 15/15 (Groq), 10/10 (payments), 26/26 (auto-trade).
- **Dokumentasi** — `AUTOTRADE.md` (kontrak API, model keselamatan, deployment,
  batasan fee collection).

### Changed — Real Trading UI (8 kripto + pendedahan fee)
- **Pilihan aset** — Real Trading hanya membenarkan 8 pasangan kripto Binance Spot:
  **BTC, ETH, SOL, BNB, XRP, ADA, DOGE, LINK**. Logam, tenaga, forex, indeks dan
  saham disembunyikan daripada pemilih aset Real Trading.
- **Pendedahan performance fee** — UI menyatakan **10% performance fee** ditolak
  daripada baki kredit **Alpha Vault**, bukan daripada akaun Binance pengguna.
- **Backend production** — build production menggunakan lalai
  `https://blackvant-autotrade.blackvant.workers.dev`; boleh ditindih dengan
  `VITE_REAL_TRADING_API_URL`.

## [1.22.0] - 2026-10-20

### Added — Real Auto-Trade UI (Hybrid Model)
- **Tab Alpha Vault** — dua tab: **Simulation** (fungsi sedia ada) dan **Real Trading (API)**, dengan state tab disimpan dalam URL (`?tab=real`).
- **Paywall Premium** — kad **Premium Feature · $19/month** dengan butang **Subscribe Now** yang membuka checkout (env `VITE_REAL_TRADING_CHECKOUT_URL` atau invoice Worker `package: 'premium'`).
- **Sambungan Binance** — borang **Binance API Key** dan **Binance Secret Key** jenis password dengan ikon mata, amaran **“Do NOT enable Withdrawal permissions”**, dan butang **Connect Exchange**.
- **Meja Real Trading** — paparan bergaya Simulation dengan **Real P&L**, harga live, baki Alpha Vault, kos **5 Kredit per trade**, dan butang **Stop & Withdraw Profits**.
- **Keselamatan** — kunci API tidak pernah disimpan di localStorage; sambungan preview kekal dalam memori tab sehingga backend trading (`VITE_REAL_TRADING_API_URL`) dikonfigurasi.
- **Langganan** — Worker pembayaran menyokong pakej `premium` ($19) dan memanggil RPC `activate_auto_trade_subscription` (30 hari, idempotent per `payment_id`) melalui webhook NOWPayments.
- **Status rasmi** — UI membaca `get_auto_trade_status()`: akses langganan, tarikh luput, kunci Binance, baki Alpha Vault, kos 5 kredit, dan posisi terbuka.
- **Posisi sebenar** — senarai posisi spot daripada `auto_trade_positions` (RLS) dengan Real P&L, kuantiti, dan butang **Stop & Withdraw Profits** melalui backend trading.
- **Terjemahan** — EN, ID, ZH dan ES untuk semua teks tab, paywall, sambungan, dan real trading.
- **Dokumentasi** — `VITE_REAL_TRADING_API_URL` dan `VITE_REAL_TRADING_CHECKOUT_URL` ditambah ke `.env.example`.

## [1.21.0] - 2026-10-20

### Changed — Affiliate 4-Tier Empire Map (UI)
- **Modal Affiliate** — visual piramid 4 tingkat: Tier 1 `+90 Credits / 10% Cash`, Tier 2 `+10 / 3%`, Tier 3 `+5 / 2%`, Tier 4 `+2 / 1%`.
- **Status berperingkat** — Tier 1 terbuka; Tier 2–4 memaparkan ikon kunci, syarat dan progress bar (`3 Active Directs`, `10 Directs & 5 Squad`, `Founding Badge`).
- **Aksen premium** — kredit AI dalam putih/silver, komisen tunai dalam gold; tier terbuka mendapat border, glow dan ikon centang gold.
- **Ringkasan pendapatan** — jumlah kredit AI dan komisen tunai USD dipaparkan berasingan.
- **Landing page** — seksyen Affiliate kini memaparkan empat tier dengan syarat unlock dan kadar tunai.
- **Terjemahan** — EN, ID, ZH dan ES dikemas kini untuk semua teks 4-tier dan penjelasan bonus berasaskan Top-Up.

## [1.20.0] - 2026-10-20

### Added — Founding Affiliate Badge
- **Modal Affiliate** — progress bar **Top-Up Progress: X / 10** menggunakan data `successful_referral_topups`
- **Lencana premium** — badge **👑 Founding Affiliate** dengan gradient gold dan glow apabila `is_founding_affiliate` true
- **UserMenu & header** — ikon mahkota gold di sebelah e-mel dengan tooltip “Founding Affiliate”
- **Terjemahan** — EN, ID, ZH dan ES untuk progress, teks unlock dan nama lencana

## [1.19.0] - 2026-10-20

### Changed — Affiliate Tiered Reward
- **Modal Affiliate** — senarai ganjaran berperingkat menggantikan teks "100 kredit":
  - 🎁 +10 kredit apabila rakan mendaftar
  - 💰 +90 kredit apabila rakan membuat Top-Up pertama
  - 💸 $5 komisen tunai apabila rakan Top-Up $50 atau lebih
- **Statistik baharu** — kiraan **Sign Up** dan **Top-Up** dipaparkan dalam modal
- **Rekaan premium** — panel glassmorphism, glow gold, dan jumlah ganjaran berwarna gold
- **Landing page** — seksyen Affiliate baharu dengan tiga kad ganjaran + pautan navigasi
- **Terjemahan** — EN, ID, ZH dan ES dikemas kini untuk modal & landing page

### Backend — Affiliate Tiered Reward (Pilihan C)
- **Sign-up:** referrer kini menerima **10 kredit** `core_node` (sebelum ini 100), ledger `affiliate_signup`.
- **Top-up pertama:** webhook NOWPayments menambah **+90 kredit** `core_node` kepada referrer, sekali sahaja, ledger `affiliate_topup_bonus`.
- **High roller:** top-up **$50+** menambah **$5** ke `settlement_vault` referrer, ledger `affiliate_cash_commission`.
- `profiles.referral_bonus_claimed` + `affiliate_reward_events` UNIQUE `(payment_id, kind)` menjamin bonus tidak berganda walaupun IPN dihantar berulang.
- `handle_new_user` hanya membayar bonus jika baris profil benar-benar baru (`IF FOUND`); profil sedia ada tidak menerima +10/welcome kali kedua.
- Akaun `referred_by` sedia ada di-backfill sebagai `claimed` supaya tidak menerima +90 tambahan.
- Preflight migrasi menghentikan apply jika `ledger.type` CHECK/enum tidak membenarkan tiga jenis baharu.
- Label ledger untuk `affiliate_signup`, `affiliate_topup_bonus`, `affiliate_cash_commission` ditambah dalam EN/ID/ZH/ES.
- Worker `blackvant-payments` memanggil RPC `apply_affiliate_rewards` selepas `credit_topup` berjaya; kegagalan bonus memulangkan 500 untuk retry IPN.

### Added — Founding Affiliate Badge
- `profiles.successful_referral_topups` mengira rakan yang berjaya top-up (satu top-up pertama setiap rakan).
- `profiles.is_founding_affiliate` menandakan 100 pembawa pertama yang mencapai 10 rakan top-up.
- `system_stats.total_founding_affiliates_claimed` menyimpan kounter global 0..100.
- Badge diberi melalui `award_founding_affiliate()` dengan lock `FOR UPDATE` pada `system_stats`; slot ke-100 tidak boleh dilangkau.
- Rekod pemberian badge ditulis ke `admin_audit_log` (`founding_affiliate_awarded`).
- Migrasi mem-backfill kiraan dan badge sedia ada (susunan masa bonus ke-10, had baki slot).
- RPC `get_affiliate_stats()` memulangkan `successful_referral_topups`, `is_founding_affiliate`, `total_founding_affiliates_claimed`, `active_directs`, dan `squad_active`.

### Changed — Affiliate 4-Tier Kredit + Komisen Tunai
- Webhook walk up 4 level `referred_by` dan bayar dua komponen:
  - Tier 1 (Direct): +90 kredit DAN 10% nilai top-up
  - Tier 2 (Squad): +10 kredit DAN 3% (upline >=3 referral aktif top-up)
  - Tier 3 (Legion): +5 kredit DAN 2% (upline >=10 Tier 1 + >=5 Tier 2 aktif)
  - Tier 4 (Empire): +2 kredit DAN 1% (upline Founding Affiliate)
- Jika syarat gagal, kedua-dua ganjaran tier itu hangus; walk tetap ke level seterusnya.
- Kredit ke `treasury.core_node`, ledger `affiliate_tier1..4`; `referral_earnings` dikemas kini.
- Tunai ke `treasury.settlement_vault`, ledger `affiliate_cash_tier1..4`.
- Idempotency per `(payment_id, kind)`; setiap update `settlement_vault` guna `FOR UPDATE`.
- `profiles.has_topped_up` menandakan top-up pertama; `successful_referral_topups` naik sekali per rakan.
- Bonus signup affiliate +10 dibuang; welcome 50 kredit pendaftar baru kekal.
- Flat $5 High Roller lama dibuang; Tier 1 10% sudah memberi $5 untuk top-up $50.
- `get_affiliate_stats().cash_commission` menjumlahkan semua jenis komisen tunai.

## [1.18.0] - 2026-10-19

### Fixed — audit blackvant.space
- **Data hero landing bukan lagi angka palsu**
  - Harga, % perubahan 24j, candle dan metrik (RSI/MACD/MA20) diambil dari Binance REST (PAXG/USDT)
  - Badge bertukar `LIVE` → `DELAYED` selepas 2 min tanpa kemas kini; sumber + masa kemas kini dipaparkan
  - Jika feed gagal: nilai `—` + "data tidak tersedia" (tiada nombor rekaan)
- **Status HTTP betul** — `functions/_middleware.js` memulangkan **404 sebenar** untuk laluan tidak dikenali (sebelum ini soft-404 200); `/dashboard` → 301 `/app`
- **`robots.txt` & `sitemap.xml` sebenar** (sebelum ini kedua-duanya memulangkan index.html)
- **Header keselamatan** — HSTS, X-Frame-Options, Permissions-Policy, Referrer-Policy; CSP dihantar sebagai **Report-Only** dahulu; aset ber-hash kini `immutable, max-age=31536000`
- **Reset kata laluan** — pautan "Lupa kata laluan?", e-mel reset Supabase, skrin kata laluan baharu selepas pautan recovery
- **Halaman undang-undang** `/privacy` & `/terms` (EN + BM) + pautan di footer landing dan skrin auth

### Changed
- Metadata SEO: tajuk/description/canonical/robots per laluan (`useSeo`), `html lang` ikut bahasa aktif
- Angka aset diselaraskan kepada **16** (sebelum ini 16 vs 10 vs "8 kripto" bercanggah)
- Imej jenama: `logo-mark.png` 222 KB → WebP 14 KB; `logo-header` & `logo-watermark` juga WebP
- `h1` ditambah pada skrin auth, `alt=""` untuk logo dekoratif, input ada `id`/`name`

## [1.18.1] - 2026-10-19

### Fixed
- Label `USDBRL` betul dalam heatmap & strip mobile (sebelum ini `BRLUSD`)
- CSP Report-Only: buang `upgrade-insecure-requests` yang diabaikan browser (amaran konsol)
- Vitest hanya menjalankan unit test `src/` — ujian migrasi DB kekal di `npm run test:db`

## [1.17.0] - 2026-10-19

### Security
- **Credit enforcement dipindahkan ke Cloudflare Worker (`blackvant-groq`)**
  - Wajib `Authorization: Bearer <Supabase JWT>` — tanpa/salah → **401**
  - Panggil RPC `deduct_ai_credit()` di server — baki 0 → **402 `insufficient_credits`**
  - Hanya selepas berjaya barulah request diteruskan ke Groq
  - Header `x-credit-balance` memulangkan baki baharu (CORS exposed)
  - **Lubang API abuse ditutup** — panggilan terus tanpa JWT ditolak
- Frontend tidak lagi memanggil RPC potongan kredit
  - `chatService` menghantar JWT + mengendalikan 401/402
  - `useChat` buang mesej optimistik bila 402 + papar popup
  - `useChatStore.removeMessages()` ditambah

### Changed
- Dev juga melalui Worker (bukan Vite proxy) — enforcement konsisten
- Mesej ralat kredit dikemas kini (ID/EN)

## [1.16.0] - 2026-10-19

### Added
- **NOWPayments — top-up kredit kripto**
  - Worker `blackvant-payments` (`/invoice`, `/webhook`, `/health`)
  - Jadual `payment_intents` + `payments` (RLS, service_role sahaja)
  - RPC `credit_topup()` — idempotent (payment_id unik), kredit ke `vant_reserve` + ledger `topup`
  - Pengesahan **HMAC-SHA512** (`x-nowpayments-sig`) untuk webhook
  - Modal **Top Up** di Treasury (4 pakej: $10=500 … $100=5000)
  - Pakej & kredit ditentukan **server-side** (tidak boleh dimanipulasi frontend)
  - Selepas bayar: `?topup=success` + refresh baki automatik

## [1.15.0] - 2026-10-18

### Added
- **Sokongan 4 bahasa: EN · ID · 简体中文 (zh) · Español (es)**
  - `src/i18n/zh.ts` + `src/i18n/es.ts` (override kepada EN)
  - Terjemahan: auth, header/nav, sidebar, treasury, alpha vault, chat, radar,
    landing, metrics, predictions, news, assets & timeframe
  - `Language = 'id' | 'en' | 'zh' | 'es'` + fallback ke EN
- **Dropdown bahasa** (`LanguageMenu`) — ikon Globe + 4 pilihan
  - Digunakan di Header dashboard, AppHeader (Treasury/Alpha), AuthScreen, Landing
- **Auto-detect bahasa browser** pada lawatan pertama
  (`zh-*` → zh, `es-*` → es, `id-*` → id, lain → en)

## [1.14.1] - 2026-10-18

### Fixed
- **Modal Affiliate: pautan penuh & butang Copy Link**
  - URL penuh dipaparkan sebagai teks (`https://blackvant.space/?ref=CODE`) dalam kotak border
  - Butang **“Salin Pautan” / “Copy Link”** dengan ikon `Copy`
  - Maklum balas **“Tersalin!” / “Copied!”** selama **2 saat**
  - Susun atur bertindan di mobile, sebaris di desktop

## [1.14.0] - 2026-10-18

### Added
- **6 aset TradFi (Binance Futures)**
  - Logam: `XPTUSD` (Platinum), `XPDUSD` (Palladium), `COPPERUSD` (Copper)
  - Tenaga: `WTIUSD` (WTI), `BRENTUSD` (Brent), `NATGASUSD` (Natural Gas)
  - `SYMBOL_TO_FUTURES` + REST `fapi/v1/klines` + WS `fstream.binance.com`
  - Bootstrap sejarah (6 aset) + polling harga Futures setiap 30s
  - Ikon CoinIcon, nama ID/EN, `ALL_ASSETS` kini **16 aset**
- **Market Heatmap** (`src/components/MarketHeatmap.tsx`)
  - Grid Finviz-style 16 aset, % perubahan 24J dari candle store
  - Warna 4 tahap (hijau/merah terang & gelap) + kelabu
  - Klik sel → tukar simbol aktif
  - Toggle **Senarai / Heatmap** di Sidebar
- **Economic Calendar** (`src/components/EconomicCalendar.tsx`)
  - Tab baharu **Kalendar** di panel kanan
  - Widget TradingView (dark, transparent) + nota kredit
- Alpha Vault: 8 pasaran (BTC, ETH, XPT, XPD, CU, WTI, BRT, NG) + DB constraint

## [1.13.2] - 2026-10-18

### Changed
- **App kini guna USD sahaja** (tiada lagi RM)
  - Settlement Vault → `$1,234.50` (format en-US)
  - Ledger settlement → USD
  - Label dompet: “Komisen tunai (USD)” / “Cash commissions (USD)”
  - Kunci `treasury.unit.rm` dibuang
  - Utiliti `formatCurrency()` kini **USD sahaja** (tiada parameter MYR)
  - Pricing: “Harga dalam USD”

## [1.13.1] - 2026-10-18

### Fixed
- **Format mata wang diseragamkan di seluruh app**
  - `src/utils/format.ts`:
    - `formatCurrency(amount, 'MYR')` → `RM 1,234.50` (ms-MY)
    - `formatCurrency(amount, 'USD')` → `$1,234.50` (en-US)
    - `formatCredits(amount, 'id' | 'en')` → pemisah locale
  - Treasury: **Settlement Vault guna MYR** (tiada lagi “RM … RM” berganda)
  - Ledger: settlement guna format MYR; kredit guna format kredit
  - Landing Pricing: badge **“Harga dalam USD”**
  - 6 ujian baharu untuk format (jumlah 16)

## [1.13.0] - 2026-10-18

### Added
- **Alpha Vault — simulasi auto-trade (Fasa 8)**
  - Jadual `public.active_bots` (satu bot/pengguna, RLS baca-sendiri, `asset` BTC/ETH)
  - RPC **`bot_start`** — potong modal dari `alpha_vault` (`FOR UPDATE`) + ledger `bot_start`
  - RPC **`bot_update_pnl`** — heartbeat P&L (30s) ke `current_pnl`
  - RPC **`bot_stop`** — kira P&L, **performance fee 20%** atas keuntungan,
    pulangkan modal + untung bersih, tulis `bot_settle` + `performance_fee`
  - Halaman **`/alpha-vault`** (protected): 3 strategi, pilih BTC/ETH, modal,
    P&L live, butang stop & settle, ringkasan settle
  - Pautan **“Buka Auto-Trade”** pada kad Alpha Vault di Treasury
- `fetchTickerPrice()` — harga entry/exit dari Binance REST
- P&L live dari WebSocket Binance sedia ada (tiada API baharu)

### Nota
- Simulasi sahaja — tiada pesanan sebenar dihantar.

## [1.12.0] - 2026-10-18

### Changed — KRITIKAL
- **Kredit AI (Core Node) tidak lagi boleh masuk Alpha Vault (modal trade)**
  - ✅ `vant_reserve → core_node`
  - ✅ `vant_reserve → alpha_vault`
  - ✅ `alpha_vault → vant_reserve` (tarik modal)
  - ❌ `core_node → alpha_vault` (lubang kebocoran ditutup)
  - ❌ `core_node → vant_reserve`
  - ❌ `alpha_vault → core_node`
- RPC `treasury_transfer` dikemas kini → PostgREST pulangkan **HTTP 403**
- UI Treasury:
  - `DARI = Core Node` → dropdown **KE disabled** + “Tiada pilihan”, butang hantar disabled
  - Kad Core Node: nota “Kredit Core Node hanya untuk penggunaan AI”
  - Kad Alpha Vault: butang **“Tarik ke VANT Reserve”**
  - Teks peraturan dikemas kini

## [1.11.2] - 2026-10-18

### Added
- **Akses pantas Treasury di Sidebar** (atas sekali, sebelum Watchlist)
  - Ikon Wallet + label Treasury + badge **⚡ baki Core Node**
  - Klik → `/treasury` (tutup drawer di mobile)
  - Baki dimuat semula apabila tetingkap kembali fokus
- Menu Treasury dalam UserMenu **dikekalkan** sebagai pilihan kedua

## [1.11.1] - 2026-10-18

### Fixed
- **Peraturan pindahan Treasury (blueprint sebenar)**
  - ✅ `vant_reserve → core_node`
  - ✅ `vant_reserve → alpha_vault`
  - ✅ `core_node ↔ alpha_vault`
  - ❌ `core_node`/`alpha_vault → vant_reserve` (kredit tidak boleh jadi tunai)
  - `settlement_vault` kekal admin/sistem sahaja
- VANT Reserve kini dipaparkan sebagai **kredit** (bukan RM)
- Kad VANT Reserve: butang pantas **“→ Ke Core”** dan **“→ Ke Alpha”**
- Borang pindahan: dropdown **Dari/Ke** — hanya arah sah dipaparkan (auto-reset bila tukar sumber)

## [1.11.0] - 2026-10-18

### Added
- **BlackVant Treasury — 4 dompet**
  - `public.treasury`: `vant_reserve`, `core_node`, `alpha_vault`, `settlement_vault` (+ CHECK ≥ 0)
  - `public.ledger`: buku rekod semua pergerakan (RLS baca-sendiri, index `user_id, created_at`)
  - Bonus alu-aluan **50 kredit** ke Core Node (trigger `handle_new_user`) + entri ledger
  - RPC **`treasury_transfer`** (security definer): `SELECT … FOR UPDATE`, whitelist
    Core ↔ Alpha, tiada overdraft, tulis 2 entri ledger (atomik)
  - RPC **`treasury_admin_credit`** — `service_role` sahaja (top-up / komisen)
  - Halaman **`/treasury`** (protected): 4 kad dompet, jumlah kredit, borang pindahan, ledger
  - Menu pengguna → **Treasury**

### Changed
- `handle_new_user` kini mencipta treasury + bonus 50
- Backfill treasury untuk akaun sedia ada

## [1.10.0] - 2026-10-18

### Added
- **Landing page awam (`/`)** — `src/pages/LandingPage.tsx`
  - Navbar (Features, Pricing, Affiliate, Log In, Get Started)
  - Hero "Signal, not noise." + mockup terminal CSS/SVG (tanpa imej)
  - Grid ciri (AI Analysis, Radar Alerts, Live Metrics)
  - Seksyen Pricing (Early Access percuma / Pro akan datang)
  - Seksyen Affiliate + banner `?ref=` (“Anda dijemput! 500 kredit”)
  - Footer + amaran risiko dwibahasa
- **Routing baharu**: `/` landing · `/login` auth · `/app` dashboard (protected)
- `Go to Dashboard` di navbar apabila sudah log masuk
- `Redirect` komponen (login → `/app`)

### Changed
- Dashboard dipindah ke `src/pages/DashboardPage.tsx`
  - Sambungan WebSocket/data hanya bermula di `/app`
- `notFound.cta` → “Kembali ke laman utama”
- `html { scroll-behavior: smooth }`

## [1.9.0] - 2026-10-18

### Added
- **Sistem Affiliate & Referral**
  - Jadual `public.profiles` (id → `auth.users`, RLS baca-sendiri)
  - Kolum `referral_code` (unik), `referred_by`, `referral_earnings`
  - Trigger `on_auth_user_created`: kod 8 aksara + atribusi `?ref=CODE` + kredit 500
  - RPC `get_affiliate_stats()` (security definer — statistik sendiri sahaja)
  - `src/lib/referral.ts` — tangkap/simpan kod, bina pautan
  - `src/hooks/useAffiliate.ts` + `src/components/AffiliateModal.tsx`
  - Menu pengguna → **Program Affiliate** (pautan, salin, jemputan, kredit)

### Changed
- `signUp` menghantar `referral_code` dalam metadata (dibersihkan selepas berjaya)
- Backfill profil untuk pengguna sedia ada

## [1.8.0] - 2026-10-18

### Added
- **Supabase Auth + protected routes**
  - `src/lib/supabase.ts` — klien dari `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`
  - `src/store/useAuthStore.ts` — sesi, log masuk/daftar, peta ralat → i18n
  - `src/components/AuthScreen.tsx` — skrin log masuk/daftar dwibahasa (jenama penuh)
  - `src/components/UserMenu.tsx` — avatar, e-mel, log keluar di header
- Guard `Verify Supabase config` dalam GitHub Actions (elak deploy tanpa auth)

### Changed
- `App.tsx` — gate: `loading` → LoadingScreen, tiada sesi → AuthScreen
- `Header.tsx` — menu pengguna
- README + `.env.example` — dokumentasi Supabase & auto-deploy
- Bundle: +~59 KB gz (supabase-js)

## [1.7.0] - 2026-10-18

### Changed (Prestasi)
- **Selector Zustand** — `Header`, `Sidebar`, `NewsPanel`, `PredictionLog`, `TickerTape`
  tidak lagi melanggan seluruh store (dulu re-render setiap flush 500ms)
- `WatchlistItem` + `CoinIcon` dibalut `React.memo`
- `TickerTapeItem` melanggan `candles[symbol]` sahaja

### Changed (Mobile)
- Header: pill koneksi tunjuk **dot sahaja** di mobile (`hidden sm:inline` pada teks)
- Metrik: padding kad `12px`, gap `12px`, label `text-xs`, bar RSI `h-1 rounded-full`,
  panel `p-4 md:p-6`
- Chart: `pt-2` di mobile (nafas dari ticker)
- Bottom nav: terapung `bottom-4`, `rounded-full`, butang `px-3 py-2`, badge alert `16×16 text-[10px]`
- Root `overflow-x-hidden` (tiada scroll mendatar)

### Disahkan
- WebSocket/interval/observer semua dibersihkan pada unmount
- Chart guna `series.update()` (inkremental), bukan `setData()` setiap tick

## [1.6.0] - 2026-10-17

### Added
- **Cloudflare Worker sebagai proxy Groq untuk produksi**
  - URL: `https://blackvant-groq.blackvant.workers.dev/chat/completions`
  - Kunci Groq disimpan sebagai **secret** di Cloudflare (tidak masuk bundle browser)
  - CORS penuh (preflight OPTIONS + `Access-Control-Allow-Origin`)
  - Streaming SSE diteruskan tanpa buffer
- **SPA rewrite** — `public/_redirects` (Netlify/Cloudflare Pages) + `vercel.json` (Vercel)
- **Git repo** — commit pertama (82 fail) + `.gitattributes`-friendly line endings

### Changed
- `chatService.ts` — endpoint ikut persekitaran: **dev** = proxy Vite, **prod** = Cloudflare Worker
  (boleh diganti dengan `VITE_CHAT_API_URL`)
- `.env.example` — dokumen `VITE_CHAT_API_URL`

### Removed
- `public/icons.svg` + `public/favicon-old.svg.backup` (tidak dirujuk)

## [1.5.0] - 2026-10-17

### Changed
- **Logo baru: gaya chrome + gold** (rujukan: logam premium 3D)
  - `public/branding/logo.svg` — wordmark "BLACKVANT" (800×100)
    - "BLACK" = gradien **silver/chrome** · "VANT" = gradien **gold/amber**
    - Huruf geometrik **dilukis sebagai path vektor** (bukan `<text>`) — tiada kebergantungan pada font luaran (Orbitron/Michroma)
    - Huruf **"A" tanpa bar (Λ)** dibina secara geometri
    - **Bevel 3D**: sisi gelap (bawah-kanan) + highlight (atas-kiri) + bentuk utama bergradien
  - Kandungan berpusat: lebar 612 unit, offset x=94, y=15

### Nota
- Header aplikasi masih guna teks HTML (Inter, ungu/putih) — belum menggunakan aset logo baharu ini.

## [1.4.0] - 2026-10-16

### Changed
- **Logo ditukar ke gaya tipografi tulen** (rujukan: Bloomberg / Reuters / Stripe) — tiada ikon, tiada monogram dalam kotak
  - `public/branding/logo.svg` — wordmark tulen 200×50 ("Black" ungu #7c3aed + "vant" kelabu #e5e7eb), Inter Bold, tracking ketat
  - Header — gantikan `<img>` dengan **masthead tipografi** dwi-warna (tiada aset imej diperlukan)
  - `public/favicon.svg` / `favicon.ico` / `apple-touch-icon.png` — kini huruf tunggal **"B"** bergradien atas rounded square gelap
- **Dibuang:** `logo-mark.svg`, `logo-mono.svg` (mark geometrik B+V tidak lagi digunakan)

## [1.3.0] - 2026-10-16

### Added
- **Branding Blackvant (Fasa 1 — Identity)**
  - `public/branding/logo.svg` — wordmark "Blackvant" (Black = #7c3aed, vant = #e5e7eb), 200×50
  - `public/branding/logo-mono.svg` — monogram "BV" (rounded square ungu), 100×100
  - `public/favicon.svg` + `favicon.ico` (64×64) + `apple-touch-icon.png` (180×180)
  - `index.html`: pautan favicon, apple-touch-icon, `theme-color` = #7c3aed, meta description

### Changed
- **UI rebrand (Fasa 2)** — "Market AI" → **Blackvant** di seluruh aplikasi
  - Tajuk halaman: `Blackvant — Market Analysis Dashboard`
  - Header: aset `logo-mono.svg` menggantikan kotak teks "AI"; tajuk jadi "Blackvant"
  - Terjemahan `app.title`/`app.description`/`header.title` (ID & EN)
  - Prompt sistem Chatbot: "Blackvant Assistant"
  - README, `package.json` description, komen kod
- `package.json` versi → 1.3.0

## [1.2.0] - 2026-10-16

### Added
- **Emas (XAUUSD) kini LIVE** melalui Binance PAXG/USDT — 500 candle sejarah + WebSocket real-time
- **Perak (XAGUSD) kini LIVE** melalui `gold-api.com` (spot percuma tanpa kunci), disegarkan setiap 20 saat
- `src/services/metalService.ts` — harga spot logam (gold-api + sandaran metals.live) + pembina siri candle berlabuh
- `src/hooks/useMetalData.ts` — pengurusan data perak
- Sumber disemak: Yahoo Finance, Stooq, Kraken dan metals.live **tidak** berfungsi dari persekitaran ini

### Changed
- `SYMBOL_TO_BINANCE` kini memetakan `XAUUSD → paxgusdt`
- `useBinanceData` tidak lagi menetapkan status "disconnected" untuk aset bukan crypto (diserahkan kepada hook berkaitan)

### Fixed
- **LivePrice beku** — harga di sidebar/ticker tidak dikemas kini bila harga berubah (effect pulang awal sebelum `setCurrentPrice`). Kini harga sentiasa dikemas kini + flash berfungsi.

## [1.1.0] - 2026-10-16

### Changed
- Chatbot AI: backend ditukar dari OpenRouter (DeepSeek) ke **Groq**
  - Model lalai: `qwen/qwen3.8-27b` (pantas, tanpa token reasoning)
  - Boleh diubah melalui `VITE_GROQ_MODEL` dalam `.env`
  - Kunci API: `GROQ_API_KEY` (proxy `/api/groq`)
- `src/services/deepseekService.ts` → dinamakan semula `src/services/chatService.ts`

## [1.0.0] - 2026-10-16

### Added
- Initial release
- Chart live (Binance WebSocket + REST klines), candlestick `lightweight-charts` v5
- Radar AI — pindai 10 aset setiap 30 saat, deteksi 9 pola (RSI, MACD cross, golden/death cross, volume spike, breakout/breakdown), badge prioritas + toast
- Chatbot AI (DeepSeek melalui OpenRouter) dengan konteks pasar, alert, dan berita; jawapan streaming
- Bilingual (Indonesia / English) — toggle dengan persistensi localStorage
- 10 aset watchlist (2 komoditas + 8 crypto)
- Metrik Teknikal live (RSI, MACD, MA20/50, Volume) dengan badge status & indikator trend
- Berita pasar dari Cointelegraph RSS (fallback ralat + butang cuba lagi)
- Mobile responsive (drawer sidebar, bottom navigation, chart & metrik adaptif)
- Skrip `dev.ps1` — mulakan dev server dengan selamat (tutup port 5173 sahaja)
- Unit test Vitest untuk indikator teknikal (10 ujian)

### Fixed
- MACD/MA dummy tidak realistik — volatiliti candle dummy diturunkan 1% → 0.15%
- RSI untuk siri harga mendatar memulangkan 100 → kini 50 (neutral)
- Ralat React "Maximum update depth exceeded" — kemas kini WebSocket di-batch (flush 500ms) dan selector store disempitkan
- REST Binance memerlukan `symbol` huruf besar (`BTCUSDT`)
- Amaran WebSocket "connection failed" ketika tukar timeframe
- Tab Berita terpasang (sebelum ini komponen ada tetapi tidak digunakan)
