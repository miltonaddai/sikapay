/**
 * Which provider backs each layer. Everything defaults to "sandbox" (offline fixtures, no keys).
 * Flip one layer at a time once its live adapter exists, e.g. RAILS_PROVIDER=hubtel.
 */
export type Layer = "rails" | "messaging" | "ramp" | "wallets" | "xstocks" | "lending"

export const PROVIDER_OPTIONS: Record<Layer, readonly string[]> = {
  rails: ["sandbox", "hubtel", "paystack", "flutterwave", "mtn-momo", "daraja"],
  messaging: ["sandbox", "africastalking", "hubtel"],
  ramp: ["sandbox", "yellowcard", "kotani"],
  wallets: ["sandbox", "privy", "turnkey"],
  xstocks: ["sandbox", "jupiter"],
  lending: ["sandbox", "kamino", "aave"],
}

const pick = (layer: Layer) => {
  const v = (process.env[`${layer.toUpperCase()}_PROVIDER`] ?? "sandbox").toLowerCase()
  if (!PROVIDER_OPTIONS[layer].includes(v)) throw new Error(`${layer.toUpperCase()}_PROVIDER="${v}" is not one of ${PROVIDER_OPTIONS[layer].join(", ")}`)
  return v
}

export const config = {
  providers: Object.fromEntries((Object.keys(PROVIDER_OPTIONS) as Layer[]).map((l) => [l, pick(l)])) as Record<Layer, string>,
  /** Target chain. Sandbox never touches a network; "solana-devnet" is the first live target. */
  chain: process.env.CHAIN ?? "solana-devnet",
  sandbox: {
    /** FAKE MoMo numbers are a country's area code + this, e.g. "0244 000000". Never a real person's. */
    fakePhoneSuffix: process.env.FAKE_PHONE ?? "000000",
    /** How long a simulated MoMo approval takes before the webhook "arrives". */
    settleMs: Number(process.env.SANDBOX_SETTLE_MS ?? 1500),
  },
}
