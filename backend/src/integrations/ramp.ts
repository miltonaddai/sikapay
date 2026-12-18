/**
 * Layer 2: African fiat <-> USDC ramp (the auto-park bridge).
 * Live targets: Yellow Card, Kotani Pay.
 */
import { bus, money, nowIso, toMajor, uid, type Money } from "./core.js"
import { FX_MID, RAMP_PRICING } from "./fixtures.js"

export interface RampQuote {
  id: string
  side: "on" | "off" // on = local -> USDC, off = USDC -> local
  pay: Money
  receive: Money
  /** Local units per 1 USDC after spread. */
  rate: number
  fee: Money
  expiresAt: string
}

export interface RampOrder {
  id: string
  quoteId: string
  ownerId: string
  pay: Money
  receive: Money
  status: "settled" | "failed"
  createdAt: string
}

export interface FiatRamp {
  readonly name: string
  quote(input: { pay: Money; to: string }): Promise<RampQuote>
  execute(quoteId: string, ownerId: string): Promise<RampOrder>
}

/* ---------------------------------------------------------------- sandbox */

export class SandboxRamp implements FiatRamp {
  readonly name = "sandbox"
  private quotes = new Map<string, RampQuote>()

  async quote({ pay, to }: { pay: Money; to: string }): Promise<RampQuote> {
    const side = to === "USDC" ? "on" : pay.currency === "USDC" ? "off" : null
    if (!side) throw new Error("Ramp converts between a local currency and USDC")
    const local = side === "on" ? pay.currency : to
    const mid = FX_MID[local]
    if (!mid) throw new Error(`No ramp liquidity for ${local}`)

    const spread = RAMP_PRICING.spreadBps / 10_000
    const feePct = RAMP_PRICING.feeBps / 10_000
    // The merchant always gets the worse side of the spread.
    const rate = side === "on" ? mid * (1 + spread) : mid * (1 - spread)
    const fee = money(pay.currency, toMajor(pay) * feePct)
    const net = toMajor(pay) - toMajor(fee)
    const receive = money(to, side === "on" ? net / rate : net * rate)

    const q: RampQuote = { id: uid("rq"), side, pay, receive, rate, fee, expiresAt: new Date(Date.now() + RAMP_PRICING.quoteTtlSec * 1000).toISOString() }
    this.quotes.set(q.id, q)
    return q
  }

  async execute(quoteId: string, ownerId: string): Promise<RampOrder> {
    const q = this.quotes.get(quoteId)
    if (!q) throw new Error("Unknown quote")
    if (Date.parse(q.expiresAt) < Date.now()) throw new Error("Quote expired, request a new one")
    this.quotes.delete(quoteId)
    const order: RampOrder = { id: uid("ro"), quoteId, ownerId, pay: q.pay, receive: q.receive, status: "settled", createdAt: nowIso() }
    bus.emitEvent("ramp.settled", order)
    return order
  }
}
