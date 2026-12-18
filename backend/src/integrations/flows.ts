/**
 * Business flows built only on the layer interfaces, so they work unchanged on live providers.
 *
 *   QR/USSD sale ──> rails.collect ──webhook──> collection.updated (succeeded)
 *                                                 ├─> record sale (feeds underwriting)
 *                                                 ├─> auto-park: ramp.quote(parkPct) -> ramp.execute -> USDC in wallet
 *                                                 └─> SMS receipt to payer
 */
import { bus, fmt, money, toMajor, type Money } from "./core.js"
import { FX_MID } from "./fixtures.js"
import { integrations } from "./registry.js"
import type { UssdContext } from "./messaging.js"
import { underwrite } from "./lending.js"

export interface IntegrationMerchant {
  id: string
  name: string
  phone: string
  railId: string
  currency: string
  autoParkPct: number
}

const merchants = new Map<string, IntegrationMerchant>()
export const sales: { merchantId: string; collectionId: string; amount: Money; amountUsd: number; parked?: Money; at: string }[] = []

const norm = (p: string) => p.replace(/[\s+()-]/g, "").toUpperCase()

export function upsertMerchant(m: IntegrationMerchant) {
  merchants.set(m.id, m)
  void integrations.wallets.getOrCreate(m.id)
  return m
}
export const getMerchant = (id: string) => merchants.get(id)
/** Most recently registered merchant with this number (sandbox merchants in a country share the FAKE number). */
export const merchantByPhone = (phone: string) => [...merchants.values()].reverse().find((m) => norm(m.phone) === norm(phone))

/** Convert an amount of local currency to USDC at the fixture mid rate (display/scoring only). */
export const toUsd = (m: Money) => (m.currency === "USDC" ? toMajor(m) : toMajor(m) / (FX_MID[m.currency] ?? NaN))

/* ---------------------------------------------------------------- auto-park */

bus.onEvent("collection.updated", async (c) => {
  if (c.status !== "succeeded") return
  const merchant = merchants.get(c.merchantId)
  const sale: (typeof sales)[number] = { merchantId: c.merchantId, collectionId: c.id, amount: c.amount, amountUsd: +toUsd(c.amount).toFixed(2), at: c.updatedAt }
  sales.unshift(sale)

  if (merchant && merchant.autoParkPct > 0) {
    try {
      const park = { currency: c.amount.currency, minor: Math.round((c.amount.minor * merchant.autoParkPct) / 100) }
      const quote = await integrations.ramp.quote({ pay: park, to: "USDC" })
      const order = await integrations.ramp.execute(quote.id, merchant.id)
      sale.parked = order.receive
    } catch (err) {
      // A failed park must never fail the sale. Live: retry queue + alert.
      console.warn("[auto-park] skipped:", (err as Error).message)
    }
  }

  const parked = sale.parked ? `, ${fmt(sale.parked)} saved` : ""
  void integrations.sms.send(c.payerPhone, `SikaPay: you paid ${fmt(c.amount)} to ${merchant?.name ?? "merchant"}. Ref ${c.providerRef}.`)
  if (merchant) void integrations.sms.send(merchant.phone, `SikaPay: received ${fmt(c.amount)} from ${c.payerPhone}${parked}. Ref ${c.providerRef}.`)
})

/* ---------------------------------------------------------------- underwriting */

export async function underwriteMerchant(merchantId: string) {
  const collateral = (await integrations.wallets.balances(merchantId)).filter((b) => b.currency !== "SOL")
  return underwrite({ salesUsd: sales.filter((s) => s.merchantId === merchantId), collateral })
}

/* ---------------------------------------------------------------- USSD wiring */

export const ussdContext: UssdContext = {
  merchantFor: (phone) => merchantByPhone(phone),
  async balanceText(id) {
    const bals = await integrations.wallets.balances(id)
    const today = sales.filter((s) => s.merchantId === id && s.at.slice(0, 10) === new Date().toISOString().slice(0, 10))
    const m = merchants.get(id)!
    const todayLocal = today.reduce((a, s) => a + s.amount.minor, 0)
    return [`Today: ${fmt({ currency: m.currency, minor: todayLocal })} (${today.length} sales)`, ...bals.map(fmt)].join("\n")
  },
  async requestPayment(id, payerPhone, amountMajor) {
    const m = merchants.get(id)!
    const c = await integrations.rails.collect({ railId: m.railId, payerPhone, amount: money(m.currency, amountMajor), merchantId: id, description: `Payment to ${m.name}` })
    return `Request sent to ${payerPhone} for ${fmt(c.amount)}. You'll get an SMS when it's paid.`
  },
  setAutoPark(id, pct) {
    const m = merchants.get(id)
    if (m) m.autoParkPct = pct
  },
  recentSalesText(id) {
    const list = sales.filter((s) => s.merchantId === id).slice(0, 4)
    return list.length ? list.map((s) => `${fmt(s.amount)} ${s.at.slice(11, 16)}`).join("\n") : "No sales yet."
  },
}
