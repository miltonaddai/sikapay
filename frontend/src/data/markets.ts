export type CountryCode = "GH" | "KE" | "NG" | "SN" | "CI" | "ZA" | "UG"

/**
 * FAKE MoMo phone numbers: each country's mobile area code + this, e.g. "0244 000000".
 * Set VITE_FAKE_PHONE in frontend/.env to change it. Never use a real person's number.
 * (Read defensively: the backend tests import market data under plain Node, where import.meta.env is undefined.)
 */
export const FAKE_PHONE_SUFFIX: string = (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_FAKE_PHONE || "000000"
const fakePhone = (areaCode: string) => `${areaCode} ${FAKE_PHONE_SUFFIX}`

export interface Provider {
  id: string
  name: string
  short: string
  color: string
  ussd: string
  kind: "mobile-money" | "wallet" | "bank" | "qr"
}

export interface Market {
  code: CountryCode
  country: string
  flag: string
  currency: string
  symbol: string
  /** Local currency units per 1 USD (sandbox reference rate) */
  usdRate: number
  locale: string
  decimals: number
  dial: string
  /** Mobile area code, used to build the FAKE sandbox number. */
  areaCode: string
  /** Phone input placeholder and demo number: the FAKE sandbox number (area code + FAKE_PHONE_SUFFIX). */
  phonePlaceholder: string
  providers: Provider[]
  presets: number[]
  /** Annual local-currency depreciation vs USD used by the inflation shield chart */
  depreciation: number
}

export const MARKETS: Market[] = [
  {
    code: "GH",
    country: "Ghana",
    flag: "🇬🇭",
    currency: "GHS",
    symbol: "₵",
    usdRate: 15.4,
    locale: "en-GH",
    decimals: 2,
    dial: "+233",
    areaCode: "0244",
    phonePlaceholder: fakePhone("0244"),
    providers: [
      { id: "mtn-gh", name: "MTN MoMo", short: "MTN", color: "#F5B731", ussd: "*170#", kind: "mobile-money" },
      { id: "telecel-gh", name: "Telecel Cash", short: "Telecel", color: "#D95D39", ussd: "*110#", kind: "mobile-money" },
      { id: "at-gh", name: "AirtelTigo Money", short: "AT", color: "#0A4D3C", ussd: "*110#", kind: "mobile-money" },
    ],
    presets: [5, 10, 20, 50, 100, 200],
    depreciation: 0.18,
  },
  {
    code: "KE",
    country: "Kenya",
    flag: "🇰🇪",
    currency: "KES",
    symbol: "KSh",
    usdRate: 129.5,
    locale: "en-KE",
    decimals: 2,
    dial: "+254",
    areaCode: "0712",
    phonePlaceholder: fakePhone("0712"),
    providers: [
      { id: "mpesa-ke", name: "M-Pesa", short: "M-Pesa", color: "#10B981", ussd: "*334#", kind: "mobile-money" },
      { id: "airtel-ke", name: "Airtel Money", short: "Airtel", color: "#D95D39", ussd: "*334#", kind: "mobile-money" },
    ],
    presets: [50, 100, 200, 500, 1000, 2500],
    depreciation: 0.07,
  },
  {
    code: "NG",
    country: "Nigeria",
    flag: "🇳🇬",
    currency: "NGN",
    symbol: "₦",
    usdRate: 1530,
    locale: "en-NG",
    decimals: 2,
    dial: "+234",
    areaCode: "0803",
    phonePlaceholder: fakePhone("0803"),
    providers: [
      { id: "opay-ng", name: "OPay", short: "OPay", color: "#10B981", ussd: "*955#", kind: "wallet" },
      { id: "palmpay-ng", name: "PalmPay", short: "PalmPay", color: "#0A4D3C", ussd: "*861#", kind: "wallet" },
      { id: "nip-ng", name: "NIP Instant Bank Transfer", short: "NIP", color: "#D99B26", ussd: "*737#", kind: "bank" },
    ],
    presets: [500, 1000, 2000, 5000, 10000, 20000],
    depreciation: 0.24,
  },
  {
    code: "SN",
    country: "Senegal",
    flag: "🇸🇳",
    currency: "XOF",
    symbol: "CFA",
    usdRate: 565,
    locale: "fr-SN",
    decimals: 0,
    dial: "+221",
    areaCode: "77",
    phonePlaceholder: fakePhone("77"),
    providers: [
      { id: "wave-sn", name: "Wave", short: "Wave", color: "#3B82F6", ussd: "*708#", kind: "mobile-money" },
      { id: "orange-sn", name: "Orange Money", short: "Orange", color: "#F97316", ussd: "#144#", kind: "mobile-money" },
    ],
    presets: [500, 1000, 2500, 5000, 10000, 25000],
    depreciation: 0.03,
  },
  {
    code: "CI",
    country: "Côte d'Ivoire",
    flag: "🇨🇮",
    currency: "XOF",
    symbol: "CFA",
    usdRate: 565,
    locale: "fr-CI",
    decimals: 0,
    dial: "+225",
    areaCode: "07",
    phonePlaceholder: fakePhone("07"),
    providers: [
      { id: "wave-ci", name: "Wave", short: "Wave", color: "#3B82F6", ussd: "*155#", kind: "mobile-money" },
      { id: "orange-ci", name: "Orange Money", short: "Orange", color: "#F97316", ussd: "#144#", kind: "mobile-money" },
    ],
    presets: [500, 1000, 2500, 5000, 10000, 25000],
    depreciation: 0.03,
  },
  {
    code: "ZA",
    country: "South Africa",
    flag: "🇿🇦",
    currency: "ZAR",
    symbol: "R",
    usdRate: 18.2,
    locale: "en-ZA",
    decimals: 2,
    dial: "+27",
    areaCode: "082",
    phonePlaceholder: fakePhone("082"),
    providers: [
      { id: "snapscan-za", name: "SnapScan", short: "SnapScan", color: "#0A4D3C", ussd: "QR", kind: "qr" },
      { id: "ozow-za", name: "Ozow", short: "Ozow", color: "#D99B26", ussd: "EFT", kind: "bank" },
      { id: "eft-za", name: "Instant EFT", short: "EFT", color: "#D95D39", ussd: "EFT", kind: "bank" },
    ],
    presets: [20, 50, 100, 200, 500, 1000],
    depreciation: 0.05,
  },
  {
    code: "UG",
    country: "Uganda",
    flag: "🇺🇬",
    currency: "UGX",
    symbol: "USh",
    usdRate: 3680,
    locale: "en-UG",
    decimals: 0,
    dial: "+256",
    areaCode: "0772",
    phonePlaceholder: fakePhone("0772"),
    providers: [
      { id: "mtn-ug", name: "MTN MoMo", short: "MTN", color: "#F5B731", ussd: "*165#", kind: "mobile-money" },
      { id: "airtel-ug", name: "Airtel Money", short: "Airtel", color: "#D95D39", ussd: "*185#", kind: "mobile-money" },
    ],
    presets: [2000, 5000, 10000, 20000, 50000, 100000],
    depreciation: 0.06,
  },
]

export const CATEGORIES = ["Market Trader", "Farmer / Agro", "Shop / Kiosk", "Wholesale"] as const
export type Category = (typeof CATEGORIES)[number]

/** The FAKE sandbox MoMo number for a country, e.g. fakePhoneFor("GH") === "0244 000000". */
export const fakePhoneFor = (code: CountryCode) => marketByCode(code).phonePlaceholder

export function marketByCode(code: CountryCode): Market {
  return MARKETS.find((m) => m.code === code) ?? MARKETS[0]
}

export function providerById(market: Market, id: string): Provider {
  return market.providers.find((p) => p.id === id) ?? market.providers[0]
}

export function formatLocal(amount: number, market: Market, opts?: { compact?: boolean }): string {
  const n = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: market.decimals,
    maximumFractionDigits: market.decimals,
    notation: opts?.compact && Math.abs(amount) >= 1_000_000 ? "compact" : "standard",
  }).format(amount)
  return market.symbol === "CFA" ? `${n} CFA` : `${market.symbol}${n}`
}

export function formatUsd(amount: number, digits = 2): string {
  return "$" + new Intl.NumberFormat("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(amount)
}

export function toUsd(local: number, market: Market): number {
  return local / market.usdRate
}

export function fromUsd(usd: number, market: Market): number {
  return usd * market.usdRate
}
