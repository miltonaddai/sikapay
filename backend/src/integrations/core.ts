import { EventEmitter } from "node:events"
import { createHash, randomBytes } from "node:crypto"

/* ------------------------------------------------------------------ money */

/** Decimal places per asset. Money is always stored as integer minor units. */
export const DECIMALS: Record<string, number> = {
  GHS: 2, KES: 2, NGN: 2, ZAR: 2, XOF: 0, UGX: 0,
  USDC: 6, USDT: 6, SOL: 9, BTC: 8,
  // xStocks are SPL tokens; 8 is the sandbox assumption, confirm per mint before going live.
  NVDAx: 8, AAPLx: 8, SPYx: 8, TSLAx: 8, MSFTx: 8, GLDx: 8,
}

export interface Money {
  currency: string
  /** Integer amount in the asset's smallest unit (pesewas, cents, USDC base units…). */
  minor: number
}

const dp = (currency: string) => {
  const d = DECIMALS[currency]
  if (d === undefined) throw new Error(`Unknown currency/asset: ${currency}`)
  return d
}

export const money = (currency: string, major: number): Money => ({ currency, minor: Math.round(major * 10 ** dp(currency)) })
export const toMajor = (m: Money) => m.minor / 10 ** dp(m.currency)
export const fmt = (m: Money) => `${toMajor(m).toFixed(Math.min(dp(m.currency), 2))} ${m.currency}`

/* -------------------------------------------------------------- utilities */

export const uid = (prefix: string) => `${prefix}_${randomBytes(6).toString("hex")}`
export const nowIso = () => new Date().toISOString()

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
export function base58(buf: Uint8Array): string {
  let n = BigInt("0x" + Buffer.from(buf).toString("hex"))
  let out = ""
  while (n > 0n) { out = B58[Number(n % 58n)] + out; n /= 58n }
  for (const b of buf) { if (b !== 0) break; out = "1" + out }
  return out
}
/** Deterministic fake address / signature, so sandbox data is stable across restarts. */
export const fakeKey = (seed: string, bytes = 32) => base58(createHash("sha256").update(seed).digest().subarray(0, bytes))

/** Raised when a layer is switched to a live provider whose adapter hasn't been written yet. */
export class NotImplementedProviderError extends Error {
  constructor(layer: string, provider: string) {
    super(`No live adapter for ${layer} provider "${provider}" yet. Add one in src/integrations/${layer}.ts and register it in registry.ts.`)
  }
}

/* -------------------------------------------------------------- event bus */

/**
 * Every layer reports state changes here, normalized. Live adapters emit the same events from
 * their webhook handlers, so flows (auto-park, receipts…) never care which provider ran.
 */
export interface IntegrationEvents {
  "collection.updated": import("./rails.js").Collection
  "payout.updated": import("./rails.js").Payout
  "ramp.settled": import("./ramp.js").RampOrder
  "xstock.filled": import("./xstocks.js").XStockOrder
}

class Bus extends EventEmitter {
  emitEvent<K extends keyof IntegrationEvents>(type: K, payload: IntegrationEvents[K]) {
    this.emit(type, payload)
    this.emit("*", { type, payload, at: nowIso() })
  }
  onEvent<K extends keyof IntegrationEvents>(type: K, fn: (payload: IntegrationEvents[K]) => void) {
    this.on(type, fn)
  }
}
export const bus = new Bus()

/** Last N events for the debug endpoint. */
export const eventLog: { type: string; payload: unknown; at: string }[] = []
bus.on("*", (e) => { eventLog.unshift(e); eventLog.length = Math.min(eventLog.length, 200) })
