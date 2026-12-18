/**
 * Layer 4: On-chain xStocks (USDC <-> NVDAx, SPYx…).
 * Live target: Jupiter Swap API routing on Solana.
 */
import { bus, fakeKey, money, nowIso, toMajor, uid, type Money } from "./core.js"
import { USD_PRICES, XSTOCKS } from "./fixtures.js"
import type { SandboxWallets } from "./wallets.js"

export interface XStockQuote {
  id: string
  symbol: string
  side: "buy" | "sell"
  pay: Money
  receive: Money
  priceUsd: number
  slippageBps: number
  /** Swap hops, e.g. ["USDC", "NVDAx"]. Jupiter may route via SOL when live. */
  route: string[]
  expiresAt: string
}

export interface XStockOrder {
  id: string
  ownerId: string
  quote: XStockQuote
  signature: string
  status: "filled"
  createdAt: string
}

export interface XStocksVenue {
  readonly name: string
  list(): Promise<{ symbol: string; name: string; underlying: string; priceUsd: number }[]>
  /** buy: spend `amount` USDC. sell: sell `amount` of the xStock. */
  quote(input: { symbol: string; side: "buy" | "sell"; amount: Money }): Promise<XStockQuote>
  execute(quoteId: string, ownerId: string): Promise<XStockOrder>
}

/* ---------------------------------------------------------------- sandbox */

export class SandboxXStocks implements XStocksVenue {
  readonly name = "sandbox"
  private quotes = new Map<string, XStockQuote>()
  constructor(private wallets: SandboxWallets) {}

  /** Fixture price with a small, deterministic intraday wobble so charts aren't flat. */
  private price(symbol: string) {
    const base = USD_PRICES[symbol]
    if (!base) throw new Error(`Unknown xStock ${symbol}`)
    const t = Date.now() / 60_000
    return +(base * (1 + 0.004 * Math.sin(t + symbol.length))).toFixed(2)
  }

  async list() {
    return XSTOCKS.map((x) => ({ ...x, priceUsd: this.price(x.symbol) }))
  }

  async quote({ symbol, side, amount }: { symbol: string; side: "buy" | "sell"; amount: Money }) {
    const priceUsd = this.price(symbol)
    const slippageBps = 30
    const slip = slippageBps / 10_000
    if (side === "buy" && amount.currency !== "USDC") throw new Error("Buy with USDC")
    if (side === "sell" && amount.currency !== symbol) throw new Error(`Sell amount must be in ${symbol}`)
    const receive = side === "buy" ? money(symbol, (toMajor(amount) / priceUsd) * (1 - slip)) : money("USDC", toMajor(amount) * priceUsd * (1 - slip))
    const q: XStockQuote = {
      id: uid("xq"), symbol, side, pay: amount, receive, priceUsd, slippageBps,
      route: side === "buy" ? ["USDC", symbol] : [symbol, "USDC"],
      expiresAt: new Date(Date.now() + 20_000).toISOString(),
    }
    this.quotes.set(q.id, q)
    return q
  }

  async execute(quoteId: string, ownerId: string) {
    const q = this.quotes.get(quoteId)
    if (!q) throw new Error("Unknown quote")
    if (Date.parse(q.expiresAt) < Date.now()) throw new Error("Quote expired")
    this.quotes.delete(quoteId)
    await this.wallets.debit(ownerId, q.pay)
    await this.wallets.credit(ownerId, q.receive)
    const order: XStockOrder = { id: uid("xo"), ownerId, quote: q, signature: fakeKey(q.id, 64), status: "filled", createdAt: nowIso() }
    bus.emitEvent("xstock.filled", order)
    return order
  }
}
