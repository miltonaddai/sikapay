import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { marketByCode, providerById, type Category, type CountryCode, type Market, type Provider } from "@/data/markets"
import { CRYPTO, POOLS, XSTOCKS, type SandboxPreset } from "@/data/assets"

const STORAGE_KEY = "sikapay.sandbox.v1"
const THEME_KEY = "sikapay.theme"

export interface Merchant {
  id: string
  businessName: string
  category: Category
  country: CountryCode
  providerId: string
  phone: string
  autoParkPct: number
  createdAt: string
}

export type ActivityType = "qr" | "sweep" | "swap" | "xstock" | "loan" | "lend"

export interface ActivityItem {
  id: string
  type: ActivityType
  title: string
  subtitle: string
  /** Signed amount in USD for sorting/summary; display uses localAmount / assetAmount */
  usd: number
  localAmount?: number
  currency?: string
  assetAmount?: number
  asset?: string
  status: "completed" | "pending" | "active" | "repaid"
  at: string
  ref: string
  meta: Record<string, string>
}

export interface Loan {
  id: string
  principalUsd: number
  outstandingUsd: number
  termDays: number
  apr: number
  disbursedTo: "momo" | "usdc"
  at: string
}

export interface SandboxState {
  merchant: Merchant | null
  /** Local-currency wallet balance in merchant currency */
  localBalance: number
  crypto: Record<"USDC" | "USDT" | "BTC" | "SOL", number>
  stocks: Record<string, number>
  stockCost: Record<string, number>
  loan: Loan | null
  lending: Record<string, number>
  cashflowScore: number
  activity: ActivityItem[]
}

export interface SignupInput {
  businessName: string
  category: Category
  country: CountryCode
  providerId: string
  phone: string
  autoParkPct: number
}

function uid(prefix = "sp"): string {
  return prefix + "_" + Math.random().toString(36).slice(2, 10)
}

function ref(): string {
  return "SKP" + Math.random().toString(36).slice(2, 8).toUpperCase()
}

function minutesAgo(m: number): string {
  return new Date(Date.now() - m * 60_000).toISOString()
}

/** Seed a realistic starting sandbox ledger scaled to the merchant's currency. */
function seedState(input: SignupInput): SandboxState {
  const market = marketByCode(input.country)
  const provider = providerById(market, input.providerId)
  const merchant: Merchant = { id: uid("m"), ...input, createdAt: new Date().toISOString() }
  const usd = (v: number) => Math.round(v * market.usdRate * (market.decimals === 0 ? 1 : 100)) / (market.decimals === 0 ? 1 : 100)
  const park = input.autoParkPct / 100

  const sales: { label: string; usd: number; mins: number; payer: string }[] = [
    { label: "Tomato crate × 2", usd: 14.2, mins: 38, payer: "Test Payer A" },
    { label: "Plantains (bunch)", usd: 4.6, mins: 95, payer: "Test Payer B" },
    { label: "Onions 5kg", usd: 7.9, mins: 180, payer: "Test Payer C" },
    { label: "Pepper & ginger", usd: 3.1, mins: 320, payer: "Test Payer D" },
    { label: "Yam tubers × 6", usd: 18.4, mins: 1440, payer: "Test Payer E" },
  ]

  const activity: ActivityItem[] = []
  let local = usd(420)
  let usdc = 312.4
  for (const s of sales) {
    const amount = usd(s.usd)
    const parked = s.usd * park
    activity.push({
      id: uid("a"),
      type: "qr",
      title: s.label,
      subtitle: `${provider.name} · ${s.payer}`,
      usd: s.usd,
      localAmount: amount,
      currency: market.currency,
      status: "completed",
      at: minutesAgo(s.mins),
      ref: ref(),
      meta: { Payer: s.payer, Rail: provider.name, "Auto-park": `${input.autoParkPct}%` },
    })
    if (parked > 0.01) {
      activity.push({
        id: uid("a"),
        type: "sweep",
        title: "Auto-park to USDC",
        subtitle: `${input.autoParkPct}% of ${s.label}`,
        usd: parked,
        assetAmount: parked,
        asset: "USDC",
        status: "completed",
        at: minutesAgo(s.mins - 0.1),
        ref: ref(),
        meta: { "FX rate": `1 USD = ${market.usdRate} ${market.currency}`, Settled: "2.4s" },
      })
    }
    local += amount * (1 - park)
    usdc += parked
  }
  activity.push({
    id: uid("a"),
    type: "xstock",
    title: "Bought NVDAx",
    subtitle: "0.1200 shares · on-chain",
    usd: 21.89,
    assetAmount: 0.12,
    asset: "NVDAx",
    status: "completed",
    at: minutesAgo(600),
    ref: ref(),
    meta: { Price: "$182.45", Paid: "21.89 USDC" },
  })
  activity.sort((a, b) => +new Date(b.at) - +new Date(a.at))

  return {
    merchant,
    localBalance: Math.round(local * 100) / 100,
    crypto: { USDC: Math.round((usdc - 21.89) * 100) / 100, USDT: 48.5, BTC: 0.00182, SOL: 0.64 },
    stocks: { NVDAx: 0.12, SPYx: 0.05 },
    stockCost: { NVDAx: 21.89, SPYx: 30.1 },
    loan: null,
    lending: { accra: 60 },
    cashflowScore: 742,
    activity,
  }
}

const EMPTY: SandboxState = {
  merchant: null,
  localBalance: 0,
  crypto: { USDC: 0, USDT: 0, BTC: 0, SOL: 0 },
  stocks: {},
  stockCost: {},
  loan: null,
  lending: {},
  cashflowScore: 700,
  activity: [],
}

function load(): SandboxState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return EMPTY
    const parsed = JSON.parse(raw) as SandboxState
    return { ...EMPTY, ...parsed, crypto: { ...EMPTY.crypto, ...parsed.crypto } }
  } catch {
    return EMPTY
  }
}

/** Fire-and-forget sync with the Express sandbox API when it is running. */
function syncApi(path: string, body: unknown) {
  try {
    fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => {})
  } catch {
    /* standalone Vite mode */
  }
}

interface StoreValue {
  state: SandboxState
  merchant: Merchant | null
  market: Market
  provider: Provider
  theme: "light" | "dark"
  toggleTheme: () => void
  signup: (input: SignupInput) => void
  signupPreset: (preset: SandboxPreset) => void
  signOut: () => void
  updateMerchant: (patch: Partial<Merchant>) => void
  setCountry: (code: CountryCode) => void
  setAutoPark: (pct: number) => void
  receivePayment: (amount: number, label: string) => ActivityItem
  swap: (from: SwapSide, to: SwapSide, amount: number) => { received: number } | null
  tradeStock: (symbol: string, side: "buy" | "sell", usd: number) => boolean
  borrow: (usd: number, termDays: number, to: "momo" | "usdc") => boolean
  repay: (usd: number) => boolean
  lend: (poolId: string, usd: number, action: "deposit" | "withdraw") => boolean
  resetSandbox: () => void
  totals: { localUsd: number; cryptoUsd: number; stocksUsd: number; lentUsd: number; netUsd: number }
}

export type SwapSide = "LOCAL" | "USDC" | "USDT" | "BTC" | "SOL"

const StoreContext = createContext<StoreValue | null>(null)

export function SandboxProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<SandboxState>(load)
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light"
    } catch {
      return "light"
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      /* ignore */
    }
  }, [state])

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark")
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      /* ignore */
    }
  }, [theme])

  const market = marketByCode(state.merchant?.country ?? "GH")
  const provider = providerById(market, state.merchant?.providerId ?? market.providers[0].id)

  const toggleTheme = useCallback(() => setTheme((t) => (t === "dark" ? "light" : "dark")), [])

  const signup = useCallback((input: SignupInput) => {
    const next = seedState(input)
    setState(next)
    syncApi("/api/sandbox/signup", input)
  }, [])

  const signupPreset = useCallback(
    (p: SandboxPreset) =>
      signup({
        businessName: p.businessName,
        category: p.category,
        country: p.country,
        providerId: p.providerId,
        phone: p.phone,
        autoParkPct: p.autoParkPct,
      }),
    [signup],
  )

  const signOut = useCallback(() => setState((s) => ({ ...s, merchant: null })), [])

  const updateMerchant = useCallback((patch: Partial<Merchant>) => {
    setState((s) => (s.merchant ? { ...s, merchant: { ...s.merchant, ...patch } } : s))
  }, [])

  const setCountry = useCallback((code: CountryCode) => {
    setState((s) => {
      if (!s.merchant || s.merchant.country === code) return s
      const from = marketByCode(s.merchant.country)
      const to = marketByCode(code)
      const converted = (s.localBalance / from.usdRate) * to.usdRate
      return {
        ...s,
        merchant: { ...s.merchant, country: code, providerId: to.providers[0].id },
        localBalance: to.decimals === 0 ? Math.round(converted) : Math.round(converted * 100) / 100,
      }
    })
  }, [])

  const setAutoPark = useCallback((pct: number) => {
    setState((s) => (s.merchant ? { ...s, merchant: { ...s.merchant, autoParkPct: Math.max(0, Math.min(100, Math.round(pct))) } } : s))
  }, [])

  const receivePayment = useCallback(
    (amount: number, label: string): ActivityItem => {
      const m = state.merchant
      const mk = marketByCode(m?.country ?? "GH")
      const pv = providerById(mk, m?.providerId ?? mk.providers[0].id)
      const park = (m?.autoParkPct ?? 0) / 100
      const usd = amount / mk.usdRate
      const parked = Math.round(usd * park * 100) / 100
      const keepLocal = amount * (1 - park)
      const payers = ["Test Payer A", "Test Payer B", "Test Payer C", "Test Payer D", "Test Payer E", "Test Payer F"]
      const payer = payers[Math.floor(Math.random() * payers.length)]
      const item: ActivityItem = {
        id: uid("a"),
        type: "qr",
        title: label.trim() || "QR payment",
        subtitle: `${pv.name} · ${payer}`,
        usd,
        localAmount: amount,
        currency: mk.currency,
        status: "completed",
        at: new Date().toISOString(),
        ref: ref(),
        meta: {
          Payer: payer,
          Rail: pv.name,
          "Merchant number": m?.phone ?? "",
          "Auto-park": `${m?.autoParkPct ?? 0}%`,
          "Parked to USDC": parked.toFixed(2) + " USDC",
        },
      }
      setState((s) => {
        const items: ActivityItem[] = [item]
        if (parked > 0) {
          items.push({
            id: uid("a"),
            type: "sweep",
            title: "Auto-park to USDC",
            subtitle: `${m?.autoParkPct ?? 0}% of ${item.title}`,
            usd: parked,
            assetAmount: parked,
            asset: "USDC",
            status: "completed",
            at: new Date(Date.now() + 1).toISOString(),
            ref: ref(),
            meta: { "FX rate": `1 USD = ${mk.usdRate} ${mk.currency}`, Settled: "2.1s" },
          })
        }
        return {
          ...s,
          localBalance: Math.round((s.localBalance + keepLocal) * 100) / 100,
          crypto: { ...s.crypto, USDC: Math.round((s.crypto.USDC + parked) * 100) / 100 },
          cashflowScore: Math.min(850, s.cashflowScore + 1),
          activity: [...items.reverse(), ...s.activity],
        }
      })
      syncApi("/api/payments", { amount, label, currency: mk.currency })
      return item
    },
    [state.merchant],
  )

  const usdValueOf = useCallback(
    (side: SwapSide, amount: number, mk: Market) => {
      if (side === "LOCAL") return amount / mk.usdRate
      const c = CRYPTO.find((x) => x.id === side)!
      return amount * c.usdPrice
    },
    [],
  )

  const swap = useCallback(
    (from: SwapSide, to: SwapSide, amount: number) => {
      if (from === to || amount <= 0) return null
      const mk = marketByCode(state.merchant?.country ?? "GH")
      const balanceOf = (side: SwapSide) => (side === "LOCAL" ? state.localBalance : state.crypto[side])
      if (amount > balanceOf(from) + 1e-9) return null
      const usd = usdValueOf(from, amount, mk)
      const fee = usd * 0.005
      const netUsd = usd - fee
      const received = to === "LOCAL" ? netUsd * mk.usdRate : netUsd / CRYPTO.find((x) => x.id === to)!.usdPrice
      setState((s) => {
        const crypto = { ...s.crypto }
        let localBalance = s.localBalance
        if (from === "LOCAL") localBalance -= amount
        else crypto[from] -= amount
        if (to === "LOCAL") localBalance += received
        else crypto[to] += received
        const r = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d
        const item: ActivityItem = {
          id: uid("a"),
          type: "swap",
          title: `Swapped ${from === "LOCAL" ? mk.currency : from} → ${to === "LOCAL" ? mk.currency : to}`,
          subtitle: `${amount.toLocaleString("en-US", { maximumFractionDigits: 6 })} ${from === "LOCAL" ? mk.currency : from}`,
          usd,
          localAmount: from === "LOCAL" ? amount : to === "LOCAL" ? received : undefined,
          currency: mk.currency,
          assetAmount: received,
          asset: to === "LOCAL" ? mk.currency : to,
          status: "completed",
          at: new Date().toISOString(),
          ref: ref(),
          meta: { Fee: "0.5%", "USD value": "$" + usd.toFixed(2) },
        }
        return {
          ...s,
          localBalance: r(localBalance, 2),
          crypto: { USDC: r(crypto.USDC, 6), USDT: r(crypto.USDT, 6), BTC: r(crypto.BTC, 8), SOL: r(crypto.SOL, 6) },
          activity: [item, ...s.activity],
        }
      })
      syncApi("/api/treasury", { from, to, amount })
      return { received }
    },
    [state, usdValueOf],
  )

  const tradeStock = useCallback((symbol: string, side: "buy" | "sell", usd: number) => {
    const stock = XSTOCKS.find((x) => x.symbol === symbol)
    if (!stock || usd <= 0) return false
    const shares = usd / stock.price
    if (side === "buy" && usd > state.crypto.USDC + 1e-9) return false
    if (side === "sell" && shares > (state.stocks[symbol] ?? 0) + 1e-9) return false
    setState((s) => {
      const held = s.stocks[symbol] ?? 0
      const cost = s.stockCost[symbol] ?? 0
      const nextHeld = side === "buy" ? held + shares : Math.max(0, held - shares)
      const nextCost = side === "buy" ? cost + usd : held > 0 ? cost * (nextHeld / held) : 0
      const item: ActivityItem = {
        id: uid("a"),
        type: "xstock",
        title: `${side === "buy" ? "Bought" : "Sold"} ${symbol}`,
        subtitle: `${shares.toFixed(4)} shares · on-chain`,
        usd,
        assetAmount: shares,
        asset: symbol,
        status: "completed",
        at: new Date().toISOString(),
        ref: ref(),
        meta: { Price: "$" + stock.price.toFixed(2), [side === "buy" ? "Paid" : "Received"]: usd.toFixed(2) + " USDC" },
      }
      return {
        ...s,
        crypto: { ...s.crypto, USDC: Math.round((s.crypto.USDC + (side === "buy" ? -usd : usd)) * 100) / 100 },
        stocks: { ...s.stocks, [symbol]: Math.round(nextHeld * 1e6) / 1e6 },
        stockCost: { ...s.stockCost, [symbol]: Math.round(nextCost * 100) / 100 },
        activity: [item, ...s.activity],
      }
    })
    syncApi("/api/xstocks", { symbol, side, usd })
    return true
  }, [state])

  const borrow = useCallback((usd: number, termDays: number, to: "momo" | "usdc") => {
    if (usd <= 0 || state.loan) return false
    const mk = marketByCode(state.merchant?.country ?? "GH")
    setState((s) => {
      const loan: Loan = { id: uid("ln"), principalUsd: usd, outstandingUsd: usd, termDays, apr: 18, disbursedTo: to, at: new Date().toISOString() }
      const item: ActivityItem = {
        id: uid("a"),
        type: "loan",
        title: "Working-capital loan disbursed",
        subtitle: to === "momo" ? `To Mobile Money · ${s.merchant?.phone ?? ""}` : "To USDC vault",
        usd,
        assetAmount: usd,
        asset: "USDC",
        status: "active",
        at: new Date().toISOString(),
        ref: ref(),
        meta: { Term: `${termDays} days`, APR: "18%" },
      }
      return {
        ...s,
        loan,
        localBalance: to === "momo" ? Math.round((s.localBalance + usd * mk.usdRate) * 100) / 100 : s.localBalance,
        crypto: to === "usdc" ? { ...s.crypto, USDC: Math.round((s.crypto.USDC + usd) * 100) / 100 } : s.crypto,
        activity: [item, ...s.activity],
      }
    })
    syncApi("/api/lending", { action: "borrow", usd, termDays, to })
    return true
  }, [state])

  const repay = useCallback((usd: number) => {
    if (!state.loan || usd <= 0) return false
    const pay = Math.min(usd, state.loan.outstandingUsd * (1 + state.loan.apr / 100 * state.loan.termDays / 365))
    if (pay > state.crypto.USDC + 1e-9) return false
    setState((s) => {
      if (!s.loan) return s
      const owed = s.loan.outstandingUsd * (1 + s.loan.apr / 100 * s.loan.termDays / 365)
      const remaining = owed - pay
      const item: ActivityItem = {
        id: uid("a"),
        type: "loan",
        title: remaining <= 0.01 ? "Loan repaid in full" : "Loan repayment",
        subtitle: "Paid from USDC vault",
        usd: pay,
        assetAmount: pay,
        asset: "USDC",
        status: remaining <= 0.01 ? "repaid" : "active",
        at: new Date().toISOString(),
        ref: ref(),
        meta: { Remaining: "$" + Math.max(0, remaining).toFixed(2) },
      }
      return {
        ...s,
        loan: remaining <= 0.01 ? null : { ...s.loan, outstandingUsd: remaining / (1 + s.loan.apr / 100 * s.loan.termDays / 365) },
        crypto: { ...s.crypto, USDC: Math.round((s.crypto.USDC - pay) * 100) / 100 },
        activity: [item, ...s.activity],
      }
    })
    syncApi("/api/lending", { action: "repay", usd })
    return true
  }, [state])

  const lend = useCallback((poolId: string, usd: number, action: "deposit" | "withdraw") => {
    const pool = POOLS.find((p) => p.id === poolId)
    if (!pool || usd <= 0) return false
    if (action === "deposit" && usd > state.crypto.USDC + 1e-9) return false
    if (action === "withdraw" && usd > (state.lending[poolId] ?? 0) + 1e-9) return false
    setState((s) => {
      const cur = s.lending[poolId] ?? 0
      const item: ActivityItem = {
        id: uid("a"),
        type: "lend",
        title: `${action === "deposit" ? "Supplied to" : "Withdrew from"} ${pool.name}`,
        subtitle: `${pool.apy}% APY · USDC`,
        usd,
        assetAmount: usd,
        asset: "USDC",
        status: "completed",
        at: new Date().toISOString(),
        ref: ref(),
        meta: { Pool: pool.name, APY: pool.apy + "%" },
      }
      return {
        ...s,
        crypto: { ...s.crypto, USDC: Math.round((s.crypto.USDC + (action === "deposit" ? -usd : usd)) * 100) / 100 },
        lending: { ...s.lending, [poolId]: Math.round((cur + (action === "deposit" ? usd : -usd)) * 100) / 100 },
        activity: [item, ...s.activity],
      }
    })
    syncApi("/api/lending", { action, poolId, usd })
    return true
  }, [state])

  const resetSandbox = useCallback(() => {
    setState((s) => {
      if (!s.merchant) return EMPTY
      const { businessName, category, country, providerId, phone, autoParkPct } = s.merchant
      return seedState({ businessName, category, country, providerId, phone, autoParkPct })
    })
  }, [])

  const totals = useMemo(() => {
    const localUsd = state.localBalance / market.usdRate
    const cryptoUsd = CRYPTO.reduce((sum, c) => sum + state.crypto[c.id] * c.usdPrice, 0)
    const stocksUsd = XSTOCKS.reduce((sum, x) => sum + (state.stocks[x.symbol] ?? 0) * x.price, 0)
    const lentUsd = Object.values(state.lending).reduce((a, b) => a + b, 0)
    const owed = state.loan ? state.loan.outstandingUsd : 0
    return { localUsd, cryptoUsd, stocksUsd, lentUsd, netUsd: localUsd + cryptoUsd + stocksUsd + lentUsd - owed }
  }, [state, market])

  const value: StoreValue = {
    state,
    merchant: state.merchant,
    market,
    provider,
    theme,
    toggleTheme,
    signup,
    signupPreset,
    signOut,
    updateMerchant,
    setCountry,
    setAutoPark,
    receivePayment,
    swap,
    tradeStock,
    borrow,
    repay,
    lend,
    resetSandbox,
    totals,
  }

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSandbox(): StoreValue {
  const ctx = useContext(StoreContext)
  if (!ctx) throw new Error("useSandbox must be used inside SandboxProvider")
  return ctx
}
