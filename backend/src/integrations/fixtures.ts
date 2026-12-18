/**
 * Offline data for the sandbox. Rates and prices are illustrative snapshots, not live quotes.
 * Keep provider ids in sync with frontend/src/data/markets.ts.
 */
import { config } from "./config.js"

/** Mobile area code per country (kept in sync with the frontend's markets.ts areaCode). */
export const AREA_CODES: Record<string, string> = { GH: "0244", KE: "0712", NG: "0803", SN: "77", CI: "07", ZA: "082", UG: "0772" }

/** The FAKE sandbox MoMo number for a country: its area code + FAKE_PHONE, e.g. "0244 000000". */
export const fakePhone = (country = "GH") => `${AREA_CODES[country] ?? ""} ${config.sandbox.fakePhoneSuffix}`.trim()

/** Mid-market FX: local units per 1 USD. */
export const FX_MID: Record<string, number> = {
  GHS: 15.4, KES: 129.5, NGN: 1530, XOF: 565, ZAR: 18.2, UGX: 3680,
}

/** Ramp pricing the sandbox applies on top of mid (bps = 1/100 of a percent). */
export const RAMP_PRICING = { spreadBps: 80, feeBps: 50, quoteTtlSec: 30 }

/** Which aggregator would carry each local rail once live. Drives the "route" shown on receipts. */
export const RAIL_ROUTES: Record<string, { country: string; currency: string; via: string; flow: "ussd-push" | "stk-push" | "bank-transfer" | "qr" }> = {
  "mtn-gh": { country: "GH", currency: "GHS", via: "hubtel", flow: "ussd-push" },
  "telecel-gh": { country: "GH", currency: "GHS", via: "hubtel", flow: "ussd-push" },
  "at-gh": { country: "GH", currency: "GHS", via: "hubtel", flow: "ussd-push" },
  "mpesa-ke": { country: "KE", currency: "KES", via: "daraja", flow: "stk-push" },
  "airtel-ke": { country: "KE", currency: "KES", via: "flutterwave", flow: "ussd-push" },
  "opay-ng": { country: "NG", currency: "NGN", via: "paystack", flow: "bank-transfer" },
  "palmpay-ng": { country: "NG", currency: "NGN", via: "paystack", flow: "bank-transfer" },
  "nip-ng": { country: "NG", currency: "NGN", via: "paystack", flow: "bank-transfer" },
  "wave-sn": { country: "SN", currency: "XOF", via: "flutterwave", flow: "ussd-push" },
  "orange-sn": { country: "SN", currency: "XOF", via: "flutterwave", flow: "ussd-push" },
  "wave-ci": { country: "CI", currency: "XOF", via: "flutterwave", flow: "ussd-push" },
  "orange-ci": { country: "CI", currency: "XOF", via: "flutterwave", flow: "ussd-push" },
  "snapscan-za": { country: "ZA", currency: "ZAR", via: "flutterwave", flow: "qr" },
  "ozow-za": { country: "ZA", currency: "ZAR", via: "flutterwave", flow: "bank-transfer" },
  "eft-za": { country: "ZA", currency: "ZAR", via: "flutterwave", flow: "bank-transfer" },
  "mtn-ug": { country: "UG", currency: "UGX", via: "flutterwave", flow: "ussd-push" },
  "airtel-ug": { country: "UG", currency: "UGX", via: "flutterwave", flow: "ussd-push" },
}

/**
 * Sandbox outcomes: pass `simulate` on a collection to force one. Anything else succeeds.
 * (Our own convention, so tests never need special phone numbers.)
 */
export const TEST_SCENARIOS: Record<string, { outcome: "failed" | "expired"; reason: string }> = {
  insufficient_funds: { outcome: "failed", reason: "INSUFFICIENT_FUNDS" },
  declined: { outcome: "failed", reason: "PAYER_DECLINED" },
  timeout: { outcome: "expired", reason: "APPROVAL_TIMEOUT" },
}

/** Off-chain asset prices in USD (crypto + xStocks). */
export const USD_PRICES: Record<string, number> = {
  USDC: 1, USDT: 1, SOL: 214.6, BTC: 96420,
  NVDAx: 182.45, AAPLx: 246.1, SPYx: 612.3, TSLAx: 341.8, MSFTx: 478.55, GLDx: 268.9,
}

export const XSTOCKS = [
  { symbol: "NVDAx", name: "NVIDIA", underlying: "NVDA" },
  { symbol: "AAPLx", name: "Apple", underlying: "AAPL" },
  { symbol: "SPYx", name: "S&P 500 ETF", underlying: "SPY" },
  { symbol: "TSLAx", name: "Tesla", underlying: "TSLA" },
  { symbol: "MSFTx", name: "Microsoft", underlying: "MSFT" },
  { symbol: "GLDx", name: "Gold Trust", underlying: "GLD" },
] as const

export const LENDING = {
  borrowAprPct: 18,
  /** Max loan-to-value against USDC + xStocks collateral. */
  maxLtv: 0.5,
  liquidationThreshold: 0.75,
  pools: [
    { id: "accra", name: "Accra Produce Pool", country: "GH", apyPct: 9.4 },
    { id: "nairobi", name: "Nairobi Agro Pool", country: "KE", apyPct: 11.2 },
    { id: "lagos", name: "Lagos Trade Pool", country: "NG", apyPct: 13.6 },
  ],
}
