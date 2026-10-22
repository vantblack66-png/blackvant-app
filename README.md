# Blackvant — Market Analysis Dashboard

**🔗 Live:** https://blackvant.space · https://www.blackvant.space

Dashboard analisis pasaran peribadi dengan AI. Memantau emas, perak,
dan 8 kripto secara real-time. Akses dilindungi **Supabase Auth**.

## Fitur

- 🔐 Login / daftar (Supabase Auth) — dashboard dilindungi
- 📊 Chart candlestick live (Binance WebSocket)
- 🔍 Radar AI — pindai 10 aset, deteksi 9 pola
- 💬 Chatbot AI (DeepSeek) dengan konteks pasar
- 📈 Metrik Teknikal live (RSI, MACD, MA, Volume)
- 📰 Berita Cointelegraph RSS
- 🌐 Bilingual (ID/EN)
- 📱 Mobile responsive

## Cara Install

```bash
git clone <repo-url>
cd market-ai-dashboard
npm install
```

> Sudah ada projek di lokal? Cukup `cd` ke folder `market-ai-dashboard`.
> Syarat: Node.js 20.19+ atau 22.12+.

## Setup API Key

```bash
cp .env.example .env
```

Edit `.env`:

```env
DEEPSEEK_API_KEY=sk-xxxxx
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=eyJhbGciOi...
```

Dapatkan key di https://platform.deepseek.com/api_keys

> ℹ️ Model lalai ialah `deepseek-chat` (DeepSeek V3 — pantas dan murah).
> Untuk penaakulan mendalam, tetapkan `VITE_DEEPSEEK_MODEL=deepseek-reasoner`
> dalam `.env` (R1 — lebih perlahan dan lebih mahal).

## Cara Jalankan

```bash
npm run dev
```

Buka http://localhost:5173

Atau guna skrip:

```powershell
.\dev.ps1
```

> `dev.ps1` menutup **hanya** port 5173 (tidak mengganggu projek lain) lalu
> memulakan dev server.
> Jika Windows menyekat skrip:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`

## Deploy ke Produksi

Chatbot di produksi menggunakan **Cloudflare Worker** sebagai proxy (kunci DeepSeek
disimpan di Cloudflare, tidak pernah masuk ke browser):

```
Browser → https://blackvant-groq.blackvant.workers.dev/chat/completions → DeepSeek API
```

- **Dev**: `/api/deepseek` (proxy Vite) — otomatik
- **Prod**: Worker di atas — otomatik
- Ganti dengan endpoint sendiri: `VITE_CHAT_API_URL` dalam `.env`

**Untuk deploy:**
```bash
npm run build     # hasil di dist/
```
Letakkan isi `dist/` ke mana-mana host statik. SPA rewrite sudah disediakan:
- **Netlify / Cloudflare Pages** → `dist/_redirects` (otomatik)
- **Vercel** → `vercel.json` (di root projek)

> Kunci DeepSeek **tidak perlu** diletakkan pada host — ia hanya ada di Cloudflare Worker.

### Auto-deploy (GitHub Actions)

Setiap `push` ke `main` → `npm ci` → `npm run build` → `wrangler pages deploy` ke projek `blackvant`.

Secrets yang diperlukan (GitHub → Settings → Secrets and variables → Actions):

| Nama | Nilai |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Token Cloudflare (Account → Cloudflare Pages → Edit) |
| `CLOUDFLARE_ACCOUNT_ID` | ID akaun Cloudflare |
| `VITE_SUPABASE_URL` | `https://xxxxx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | anon/public key Supabase |

> Workflow akan **gagal dengan sengaja** jika `VITE_SUPABASE_*` tiada — supaya deploy
> tanpa auth tidak menimpa laman sedia ada.

## Auth (Supabase)

- Laluan: **`/`** landing awam · **`/login`** log masuk · **`/app`** dashboard (protected)
- URL + anon key dibakar semasa **build** (`VITE_*`) — bukan runtime.
- Anon key ialah kunci awam; **jangan** guna `service_role` di frontend.
- Jika env tiada, aplikasi berjalan dalam mod terbuka (tanpa login).
- Pengesahan e-mel: aktif secara lalai. Untuk daftar terus tanpa klik emel:
  Supabase Dashboard → **Authentication** → **Providers** → **Email** → matikan *Confirm email*.

## Treasury (4 dompet)

| Dompet | Kegunaan | Unit |
|---|---|---|
| VANT Reserve | Top-up tunai | USD |
| Core Node | Kredit utama + bonus alu-aluan 50 | kredit |
| Alpha Vault | Auto-trade | kredit |
| Settlement Vault | Komisen tunai | USD |

- Semua mutasi melalui RPC **`treasury_transfer`** (`security definer`) — frontend tidak
  menolak/menambah baki.
- Arah dibenarkan: **VANT Reserve → Core/Alpha sahaja (satu hala)**.
  **Core Node tidak boleh dipindahkan** (kredit AI ≠ modal trade) dan
  **Alpha Vault tidak boleh dipindahkan keluar** — `alpha_vault → vant_reserve`
  ditolak dengan `transfer_not_allowed` (HTTP 403) supaya kredit simulasi tidak
  boleh ditukar menjadi USD.
- Kadar tetap: **$1.00 = 50 kredit**. VANT Reserve ialah dompet USD; Core Node dan
  Alpha Vault menyimpan kredit integer.
- Minimum: top-up **$2.00**; VANT Reserve → Core **$5.00 (250 kredit)**;
  VANT Reserve → Alpha **$10.00 (500 kredit)**.
- RPC: `transfer_reserve_to_core(p_amount USD)`, `transfer_reserve_to_vault(p_amount USD)`.
  `transfer_vault_to_reserve(...)` masih wujud untuk keserasian tetapi kini sentiasa
  memulangkan `transfer_not_allowed`.
- Top-up boleh jumlah **tersuai** (minimum $2.00, tiada had maksimum bisnes) melalui
  Dodo (`POST /api/dodo/checkout`) dan NOWPayments (`POST /api/nowpayments/invoice`).
- Top-up Dodo/NOWPayments mengkreditkan **harga pakej sebelum cukai/fi** ke VANT Reserve.
  Cukai/fi direkod dalam `dodo_payments`/`ledger`, bukan dikreditkan. `payment_id` unik
  menjadikan webhook idempotent. Butiran: `DODO_PAYMENTS.md` dan `NOWPAYMENTS.md`.
- `treasury_admin_credit` (service_role) untuk top-up/komisen.
- Setiap pergerakan ditulis ke `ledger` (atomik). Halaman: `/treasury` (protected).

## Alpha Vault (simulasi + real trading)

- Satu bot aktif per pengguna (`active_bots`), RLS baca-sendiri.
- `bot_start` — potong modal dari Alpha Vault + ledger; `bot_update_pnl` — heartbeat 30s.
- `bot_stop` — kira P&L, **performance fee 20%** atas keuntungan:
  pulangan = modal + P&L − fee. P&L positif dihadkan oleh had seumur hidup
  `profiles.simulation_profit_credited` (**500 kredit**) kerana harga exit datang
  daripada klien; setiap settlement direkod dalam `bot_settlements` (unik
  `user_id + bot_started_at`) supaya modal tidak boleh dipulangkan dua kali.
  Kerugian dikenakan penuh dan tidak boleh melebihi modal.
- Harga entry/exit: Binance REST; P&L live: WebSocket sedia ada.
- Halaman `/alpha-vault` (protected). Tab **Simulation** tidak menghantar pesanan sebenar.
- Tab **Real Trading (API)** ialah langganan **$19/bulan**:
  - API Binance mesti hanya mempunyai **Spot Trading** — **jangan aktifkan Withdrawal**.
  - Kos **5 kredit per trade**; baki Alpha Vault dipaparkan sebelum mula.
  - `VITE_REAL_TRADING_API_URL` — backend trading selamat (kosong = mod preview).
    Kontrak frontend: `POST /keys` (simpan kunci), `DELETE /keys` (putus),
    `POST /positions/:id/close` (jual + tutup posisi).
  - `VITE_REAL_TRADING_CHECKOUT_URL` — pautan checkout pilihan; jika kosong,
    frontend memanggil `POST /api/subscription/checkout`. Endpoint menggunakan
    Dodo recurring jika `DODO_SUBSCRIPTION_PRODUCT_ID` diset, atau invoice
    NOWPayments $19/30 hari sebagai fallback. Kontrak: [`SUBSCRIPTION.md`](SUBSCRIPTION.md).
  - Webhook Dodo/NOWPayments memanggil `activate_auto_trade_subscription`
    (30 hari, idempotent per `payment_id`) dan menetapkan
    `profiles.has_auto_trade_access = true`, `subscription_expires_at`.
  - UI membaca `get_auto_trade_status()` dan `auto_trade_positions` (RLS) untuk
    status langganan, kunci Binance, Real P&L, dan posisi terbuka.
  - Backend penuh (migrasi + Worker + kontrak API + deployment) didokumenkan dalam
    [`AUTOTRADE.md`](AUTOTRADE.md). Ringkasnya:
    - `POST /keys` menyulitkan API key dengan **AES-256-GCM** sebelum simpan;
      kunci Withdraw/Internal Transfer ditolak.
    - `POST /signal` (HMAC) menyemak langganan + baki Alpha Vault, memotong
      **5 kredit**, kemudian menghantar **MARKET order** ke Binance pengguna.
    - `POST /positions/:id/close` menutup posisi menggunakan harga fill Binance
      (bukan harga daripada klien) dan mengenakan **10% performance fee** atas
      P&L bersih positif ke `platform_settlement_vault`.
  - Ujian: `npm run test:autotrade` (26), `npm run test:db` (termasuk 81 ujian
    Fasa 13 + 35 ujian Fasa 14), dan `npm run test:dodo` (15).

## Affiliate & Referral

- Setiap pengguna dapat `referral_code` unik (8 aksara) secara automatik (trigger DB).
- Pautan jemputan: `https://blackvant.space/?ref=CODE`
- Kod disimpan dalam `localStorage` sehingga pendaftaran, dihantar sebagai metadata
  `referral_code` → trigger mengisi `referred_by`, menambah **100 kredit ke Core Node**
  (boleh digunakan) dan merekod ledger `affiliate_bonus`.
- Statistik (kod, kredit, jumlah jemputan) melalui RPC `get_affiliate_stats()`
  (`security definer`, hanya baris milik pengguna sendiri).
- UI: avatar → **Program Affiliate**.

## Cara Test

```bash
npx tsc -b              # pemeriksaan TypeScript sebenar
npm test                # 21 unit test (indikator + UI)
npm run build           # build produksi
npm run test:backend    # semua ujian backend (DB + API + Worker + payments + auto-trade + Dodo)
npm run test:autotrade  # 26 ujian Worker Real Auto-Trade
npm run test:dodo       # 21 ujian Dodo (signature, amount extraction, dynamic $10k)
```

> ⚠️ Jangan guna `npx tsc --noEmit` untuk verifikasi — `tsconfig.json` memakai
> `references` + `files: []`, jadi perintah itu tidak memeriksa apa pun.

## Teknologi

- Vite + React 19 + TypeScript
- Tailwind CSS v3
- Zustand (state)
- Lightweight Charts (TradingView)
- Binance WebSocket
- DeepSeek AI
- Vitest

## Struktur Folder

```
src/
├── components/   # UI (Header, Sidebar, Chart, Metrics, Radar, Chat, News, dll)
├── hooks/        # useBinanceData, useMetalData, useRadar, useChat, useLiveMetrics, dll
├── services/     # binance, metal (emas/perak), radar, chat (DeepSeek), news
├── store/        # Zustand: market, radar, chat, news, lang
├── utils/        # indicators (RSI/MACD/MA), signals + unit test
├── types/        # market, radar, chat, news
└── i18n/         # translations (ID + EN)
```

## Disclaimer

⚠️ BUKAN nasihat keuangan. Semua keputusan trading adalah
tanggungjawab pengguna.

Data komoditas kini **live**:
- **Emas (XAUUSD)** — Binance PAXG/USDT (token emas sebagai proksi, dengan WebSocket real-time)
- **Perak (XAGUSD)** — gold-api.com (harga spot percuma tanpa kunci; sejarah candle bersifat sintetik-dilabuhkan pada harga sebenar)

Data kripto adalah live dari Binance.

## Lisensi

Private — untuk kegunaan peribadi.
