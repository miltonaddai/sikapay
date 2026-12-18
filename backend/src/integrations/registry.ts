/**
 * Builds the provider for each layer from config. Only sandbox adapters exist today; selecting a
 * live provider fails fast at startup with a pointer to where its adapter goes.
 *
 * To add one (e.g. Hubtel): implement PaymentRail in rails/hubtel.ts, then add
 * `hubtel: () => new HubtelRail(env)` to the rails map below.
 */
import { bus, NotImplementedProviderError } from "./core.js"
import { config, type Layer } from "./config.js"
import { SandboxRail, type PaymentRail } from "./rails.js"
import { SandboxSms, type SmsSender } from "./messaging.js"
import { SandboxRamp, type FiatRamp } from "./ramp.js"
import { SandboxWallets, type WalletProvider } from "./wallets.js"
import { SandboxXStocks, type XStocksVenue } from "./xstocks.js"
import { SandboxLending, type LendingProtocol } from "./lending.js"

const sandboxWallets = new SandboxWallets()

// In the sandbox nothing settles on-chain, so mirror settlements into the in-memory ledger.
// Live, USDC from the ramp lands at the wallet address and is read back from the chain.
bus.onEvent("ramp.settled", (o) => void sandboxWallets.credit(o.ownerId, o.receive))

function build<T>(layer: Layer, adapters: Record<string, () => T>): T {
  const name = config.providers[layer]
  const make = adapters[name]
  if (!make) throw new NotImplementedProviderError(layer, name)
  return make()
}

export const integrations = {
  rails: build<PaymentRail>("rails", { sandbox: () => new SandboxRail() }),
  sms: build<SmsSender>("messaging", { sandbox: () => new SandboxSms() }),
  ramp: build<FiatRamp>("ramp", { sandbox: () => new SandboxRamp() }),
  wallets: build<WalletProvider>("wallets", { sandbox: () => sandboxWallets }),
  xstocks: build<XStocksVenue>("xstocks", { sandbox: () => new SandboxXStocks(sandboxWallets) }),
  lending: build<LendingProtocol>("lending", { sandbox: () => new SandboxLending(sandboxWallets) }),
}

export function status() {
  return Object.fromEntries(Object.entries(integrations).map(([k, v]) => [k, { provider: v.name, live: v.name !== "sandbox" }]))
}
