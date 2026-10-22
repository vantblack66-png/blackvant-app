# Forex (Twelve Data) — 8 Pasangan Major

**Status:** Siap · **Pemilik:** Backend · **Kemaskini:** 22 Oktober 2026

Binance tidak menyediakan pasangan Forex. BlackVant mengambil data chart & harga
live untuk 8 pasangan major daripada **Twelve Data**, melalui proxy pelayan supaya
API key tidak pernah masuk bundle browser.

| Simbol platform | Pasangan Twelve Data |
|---|---|
| `EURUSD` | `EUR/USD` |
| `GBPUSD` | `GBP/USD` |
| `USDJPY` | `USD/JPY` |
| `AUDUSD` | `AUD/USD` |
| `USDCAD` | `USD/CAD` |
| `USDCHF` | `USD/CHF` |
| `NZDUSD` | `NZD/USD` |
| `GBPJPY` | `GBP/JPY` |

---

## 1. Seni bina

```
browser
  └─ src/services/twelveDataService.ts
       └─ GET /api/forex/time_series | /api/forex/price   (same-origin)
            ├─ dev / preview : Vite proxy  → api.twelvedata.com  (+ apikey dari .env)
            └─ production    : Cloudflare Pages Function → api.twelvedata.com (+ apikey dari Pages env)
```

**API key tidak pernah dihantar oleh browser.** `twelveDataService` tidak membaca
sebarang `VITE_*` key; ia hanya memanggil proxy.

### Fail berkaitan

| Fail | Peranan |
|---|---|
| `src/services/twelveDataService.ts` | Fetch OHLC + harga, tukar ke `Candle`, had kredit & cache |
| `src/hooks/useForexData.ts` | Isi store: candle pasangan aktif, bootstrap 7 pasangan lain, poll harga |
| `functions/api/forex/[[path]].js` | Pages Function proxy (production) |
| `vite.config.ts` | Proxy dev/preview `/api/forex` → Twelve Data |
| `supabase/migrations/20261022120000_active_bots_asset_forex7.sql` | `active_bots.asset` terima 7 simbol Forex pertama |
| `supabase/migrations/20261022130000_active_bots_asset_tonusd_gbpjpy.sql` | Tambah `GBPJPY` (dan `TONUSD`) — 42 pasaran |
| `worker-autotrade/src/binance.js` | Tolak Forex sebelum order/caj (real auto-trade) |

---

## 2. Konfigurasi

### Dev (`npm run dev` / `npm run preview`)

`.env` (bukan `.env.example`):

```env
# Tanpa prefix VITE_ — kekal di sisi server
TWELVE_DATA_API_KEY=xxxxxxxxxxxxxxxx
```

Vite membaca nilai ini melalui `loadEnv` dan menambah `apikey` pada setiap
permintaan proxy. Ia tidak dibakar ke dalam bundle.

### Production (Cloudflare Pages)

Pages project → **Settings → Environment variables** → tambah:

```
TWELVE_DATA_API_KEY = xxxxxxxxxxxxxxxx
```

Kemudian deploy semula. Tanpa nilai ini, `/api/forex/*` memulangkan
`503 forex_not_configured` dan UI kekal dengan candle terakhir/dummy.

### Pilihan

| Env | Lalai | Nota |
|---|---|---|
| `VITE_FOREX_API_URL` | `/api/forex` | Tukar jika proxy dihoskan di Worker lain |
| `VITE_FOREX_CREDIT_LIMIT` | `8` | Had kredit/minit pelan Twelve Data. Naik taraf pelan → naikkan |

---

## 3. Format data

`Candle` yang dipulangkan adalah **sama seperti Binance**:

```ts
interface Candle {
  time: number;   // Unix timestamp dalam DETIK (UTC)
  open: number;
  high: number;
  low: number;
  close: number;
  volume?: number; // Forex tiada volume pada pelan ini — medan tidak diisi
}
```

Peraturan parser (`parseTwelveDataCandles`):

- `datetime` intraday (`2026-10-22 13:00:00`) dan harian (`2026-10-22`) → saat Unix UTC.
- Siri disusun **menaik**; bar pendua (masa sama) dikekalkan yang terbaharu.
- Bar dengan harga kosong/negatif atau `high < low` dibuang.
- Chart dan indikator sedia ada (`averageVolume` menggunakan `volume ?? 0`) tidak perlu diubah.

---

## 4. API service

```ts
import {
  fetchForexCandles,
  fetchForexPrice,
  fetchForexPrices,
  isForexSymbol,
} from './services/twelveDataService';

// Chart (1 kredit, cache 60s per simbol/timeframe)
const candles = await fetchForexCandles('EURUSD', '1h', { outputSize: 500 });

// Harga live satu pasangan (1 kredit, cache 30s)
const price = await fetchForexPrice('EURUSD');

// Semua 8 pasangan dalam SATU permintaan (8 kredit, cache 60s)
const prices = await fetchForexPrices(); // { EURUSD: 1.12, ... }
```

Ralat sentiasa `ForexDataError` dengan `code`:

| `code` | Maksud |
|---|---|
| `invalid_symbol` | Bukan salah satu daripada 8 pasangan |
| `not_configured` | `TWELVE_DATA_API_KEY` tiada di pelayan |
| `unauthorized` | Key salah / tamat |
| `rate_limited` | Had kredit Twelve Data dicapai |
| `credit_limit_exceeded` | Permintaan melebihi `VITE_FOREX_CREDIT_LIMIT` |
| `invalid_response` | Respons bukan JSON / tiada candle |
| `network` | Timeout atau rangkaian gagal |
| `http_error` | Ralat upstream lain |

---

## 5. Bajet kredit (pelan Basic: 8/minit, 800/hari)

Service mengandungi **penjadual kredit** (`reserveCredits`):

- Semua permintaan disusun bersiri (satu pada satu masa).
- Rolling 60 saat tidak melebihi had (lalai 8 kredit).
- Jarak minimum 1 saat antara permintaan.
- Cache: candle 60s, harga 30s, batch harga 60s.
- Permintaan serentak untuk cache key yang sama dikongsi (`inflight`).

Kos biasa semasa membuka dashboard:

| Operasi | Kredit |
|---|---|
| Candle pasangan aktif | 1 |
| Bootstrap 7 pasangan lain (sekali per timeframe/sesi) | 7 |
| Poll harga 8 pasangan (setiap 75s) | 8 |

Bootstrap hanya berlaku sekali per timeframe dalam satu sesi; seterusnya cache
dan candle sedia ada digunakan.

---

## 6. Alpha Vault (simulasi) vs Real Auto-Trade

| | Alpha Vault (simulasi) | Real Auto-Trade (Binance) |
|---|---|---|
| Forex | **Disokong** | **Tidak disokong** |
| Sumber harga | Twelve Data | Binance sahaja |
| Order | Tiada (simulasi) | Binance Spot |

`active_bots.asset` menerima kesemua 42 pasaran (40 sedia ada + `TONUSD` +
`GBPJPY`) selepas migrasi `20261022130000_active_bots_asset_tonusd_gbpjpy.sql`.
`TONUSD` turut disokong Real Auto-Trade (Binance Spot `TONUSDT`); `GBPJPY`
hanya untuk simulasi.

Di worker, `toSpotSymbol()` menolak Forex dengan `422 forex_not_tradeable`
**sebelum** `auto_trade_charge_signal` dipanggil dan sebelum sebarang order
dihantar ke Binance. Ujian: `tests/worker-autotrade/worker.test.mjs`.

---

## 7. Ujian

```bash
npm test                                  # Vitest — parser, cache, ralat service
npm run test:db                           # PGlite — migrasi CHECK constraint
npm run test:autotrade                    # Worker — Forex ditolak sebelum order
npm run test:forex-proxy                  # Pages Function — allowlist, UTC/ASC, kunci tidak bocor
```

Semakan manual melalui dev server:

```bash
npm run dev
curl -s 'http://localhost:5173/api/forex/price?symbol=EUR/USD,GBP/USD'
curl -s 'http://localhost:5173/api/forex/time_series?symbol=EUR/USD&interval=1h&outputsize=3'
```

Respons pertama mesti mengandungi harga; tiada `apikey` dalam URL yang dipanggil
oleh browser.
