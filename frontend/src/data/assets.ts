import { fakePhoneFor } from "./markets"
export interface CryptoAsset {
  id: "USDC" | "USDT" | "BTC" | "SOL"
  name: string
  usdPrice: number
  color: string
  decimals: number
}

export const CRYPTO: CryptoAsset[] = [
  { id: "USDC", name: "USD Coin", usdPrice: 1, color: "#0E8F63", decimals: 2 },
  { id: "USDT", name: "Tether USD", usdPrice: 1, color: "#10B981", decimals: 2 },
  { id: "BTC", name: "Bitcoin", usdPrice: 96420, color: "#D99B26", decimals: 6 },
  { id: "SOL", name: "Solana", usdPrice: 214.6, color: "#D95D39", decimals: 4 },
]

export interface XStock {
  symbol: string
  name: string
  price: number
  change24h: number
  sector: string
  color: string
  spark: number[]
}

export const XSTOCKS: XStock[] = [
  { symbol: "NVDAx", name: "NVIDIA", price: 182.45, change24h: 2.84, sector: "Semiconductors", color: "#10B981", spark: [168, 170, 169, 173, 172, 176, 175, 179, 178, 181, 180, 182.45] },
  { symbol: "AAPLx", name: "Apple", price: 246.1, change24h: -0.62, sector: "Consumer Tech", color: "#14201A", spark: [249, 250, 248, 249, 247, 248, 246, 247, 245, 246, 247, 246.1] },
  { symbol: "SPYx", name: "S&P 500 ETF", price: 612.3, change24h: 0.48, sector: "Index ETF", color: "#0A4D3C", spark: [604, 606, 605, 608, 607, 609, 608, 610, 609, 611, 610, 612.3] },
  { symbol: "TSLAx", name: "Tesla", price: 341.8, change24h: 3.21, sector: "EV / Energy", color: "#D95D39", spark: [318, 322, 320, 326, 324, 330, 329, 334, 333, 338, 336, 341.8] },
  { symbol: "MSFTx", name: "Microsoft", price: 478.55, change24h: 0.91, sector: "Software / Cloud", color: "#D99B26", spark: [470, 472, 471, 474, 473, 475, 474, 476, 475, 477, 476, 478.55] },
  { symbol: "GLDx", name: "Gold Trust", price: 268.9, change24h: -0.24, sector: "Commodity", color: "#F5B731", spark: [271, 270, 272, 270, 271, 269, 270, 268, 269, 270, 269, 268.9] },
]

export interface LendPool {
  id: string
  name: string
  city: string
  flag: string
  country: "GH" | "KE" | "NG"
  apy: number
  tvlUsd: number
  utilization: number
  merchants: number
}

export const POOLS: LendPool[] = [
  { id: "accra", name: "Accra Produce Pool", city: "Makola & Agbogbloshie traders", flag: "🇬🇭", country: "GH", apy: 9.4, tvlUsd: 2_840_000, utilization: 78, merchants: 18420 },
  { id: "nairobi", name: "Nairobi Agro Pool", city: "Rift Valley & Wakulima farmers", flag: "🇰🇪", country: "KE", apy: 11.2, tvlUsd: 1_960_000, utilization: 84, merchants: 12980 },
  { id: "lagos", name: "Lagos Trade Pool", city: "Balogun & Computer Village", flag: "🇳🇬", country: "NG", apy: 13.6, tvlUsd: 3_410_000, utilization: 89, merchants: 24310 },
]

export interface SandboxPreset {
  id: string
  title: string
  subtitle: string
  flag: string
  businessName: string
  category: "Market Trader" | "Farmer / Agro" | "Shop / Kiosk" | "Wholesale"
  country: "GH" | "KE" | "NG"
  providerId: string
  phone: string
  autoParkPct: number
  accent: string
}

// FAKE demo merchants: business names are made up and every phone is the FAKE sandbox number (fakePhoneFor in data/markets.ts).
export const PRESETS: SandboxPreset[] = [
  {
    id: "demo-gh",
    title: "Demo Makola Produce",
    subtitle: "Ghana · GHS · MTN MoMo",
    flag: "🇬🇭",
    businessName: "Demo Makola Produce",
    category: "Market Trader",
    country: "GH",
    providerId: "mtn-gh",
    phone: fakePhoneFor("GH"),
    autoParkPct: 40,
    accent: "#D99B26",
  },
  {
    id: "demo-ke",
    title: "Demo Rift Valley Farms",
    subtitle: "Kenya · KES · M-Pesa",
    flag: "🇰🇪",
    businessName: "Demo Rift Valley Farms",
    category: "Farmer / Agro",
    country: "KE",
    providerId: "mpesa-ke",
    phone: fakePhoneFor("KE"),
    autoParkPct: 55,
    accent: "#10B981",
  },
  {
    id: "demo-ng",
    title: "Demo Balogun Textiles",
    subtitle: "Nigeria · NGN · OPay",
    flag: "🇳🇬",
    businessName: "Demo Balogun Textiles",
    category: "Wholesale",
    country: "NG",
    providerId: "opay-ng",
    phone: fakePhoneFor("NG"),
    autoParkPct: 70,
    accent: "#D95D39",
  },
]
