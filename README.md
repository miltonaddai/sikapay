# SikaPay

SikaPay is a Square-style mobile payment terminal for African market women, farmers and small merchants. Merchants accept payments by showing a QR code linked to their mobile money number, auto-park a share of every sale into USDC, invest parked USDC in on-chain xStocks, and borrow or lend. Everything runs in **sandbox mode**: no real money moves and all balances are simulated.

## Stack

- **Monorepo:** npm workspaces (`frontend`, `backend`)
- **Frontend:** Vite, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Radix), lucide-react, React Router, `qrcode` (real SVG QR codes)
- **Backend:** Express 5 + TypeScript, in-memory sandbox API on port 4004
- **Fonts:** Plus Jakarta Sans + JetBrains Mono (bundled via Fontsource, system fallbacks)

## Run

```bash
npm install
npm run dev
```

- Frontend: http://localhost:5173 (proxies `/api` to the backend on port 4004)
- Backend: http://localhost:4004/api/health

The UI also works standalone without the backend, because the sandbox session is stored in `localStorage`.

Build for production:

```bash
npm run build
```

## Pages

| Route | What it does |
| --- | --- |
| `/signup` | Sandbox onboarding: business/stall name, category, country & currency, mobile money provider, phone number, auto-park % slider, plus 3 one-click demo merchants (Ama's Makola Produce, Kamau Rift Valley Farms, Chidi Balogun Textiles). |
| `/pos` | Accept Payment terminal: curvy keypad, per-country amount presets, item label, auto-park preview, merchant QR payment card with a real scannable SVG QR, MoMo number, USSD fallback, and **Simulate Customer MoMo Payment** with an animated confirmation ripple. |
| `/treasury` | Combined balance, auto-park to USDC slider, local ⇄ USDC / USDT / BTC / SOL swap, vault holdings, and a curved inflation-shield chart. |
| `/xstocks` | Fractional NVDAx, AAPLx, SPYx, TSLAx, MSFTx, GLDx with animated sparklines, Buy/Sell modal and portfolio. |
| `/lending` | Borrow: amount & term sliders, disbursement to MoMo or USDC, health-factor arc gauge, repay. Lend: supply USDC to Accra Produce, Nairobi Agro and Lagos Trade pools. |
| `/activity` | Filterable, searchable ledger with a slide-over digital receipt. |

## African markets & rails

| Country | Currency | Rails |
| --- | --- | --- |
| Ghana | GHS (₵) | MTN MoMo, Telecel Cash, AirtelTigo Money (`*170#`) |
| Kenya | KES (KSh) | M-Pesa, Airtel Money (`*334#`) |
| Nigeria | NGN (₦) | OPay, PalmPay, NIP Instant Bank Transfer |
| Senegal / Côte d'Ivoire | XOF (CFA) | Wave, Orange Money |
| South Africa | ZAR (R) | SnapScan, Ozow, Instant EFT |
| Uganda | UGX (USh) | MTN MoMo, Airtel Money |

Each market has a sandbox FX rate to USD/USDC. Switch markets from the currency pill in the header.

## Design

Warm African-fintech palette: ivory `#FAF7F0`, forest emerald `#0A4D3C`, gold `#D99B26` / `#F5B731`, terracotta `#D95D39`, ink `#14201A`. Dark mode uses emerald-obsidian `#071410` with gold and mint accents. Curvy squircles, pill navigation, morphing blobs, animated SVG waves and kente-striped edges.

## Sandbox API

`GET /api/health`, `GET /api/markets`, `POST /api/sandbox/signup`, `GET|PATCH /api/merchant`, `GET|POST /api/payments`, `GET|POST /api/treasury`, `GET|POST /api/xstocks`, `GET|POST /api/lending`.

## License

[MIT](LICENSE) © 2026 The SikaPay Developers
