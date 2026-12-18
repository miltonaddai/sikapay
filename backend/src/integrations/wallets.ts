/**
 * Layer 3: Embedded wallets + gas sponsorship (no seed phrases).
 * Live targets: Privy or Turnkey for keys, Helius / Alchemy RPC + a fee payer for gas.
 */
import { fakeKey, nowIso, uid, type Money } from "./core.js"
import { config } from "./config.js"

export interface Wallet {
  ownerId: string
  chain: string
  address: string
  createdAt: string
}

export interface TransferResult {
  signature: string
  /** True when our relayer paid the network fee, so the merchant never holds SOL/ETH. */
  gasSponsored: boolean
}

export interface WalletProvider {
  readonly name: string
  getOrCreate(ownerId: string): Promise<Wallet>
  balances(ownerId: string): Promise<Money[]>
  /** Move tokens out of a merchant wallet (to another wallet or a protocol). */
  transfer(input: { ownerId: string; to: string; amount: Money; memo?: string }): Promise<TransferResult>
}

/**
 * Sandbox: an in-memory ledger. credit/debit stand in for tokens arriving on-chain
 * (from the ramp, a swap or a protocol), which a live adapter reads from the chain instead.
 */
export class SandboxWallets implements WalletProvider {
  readonly name = "sandbox"
  private wallets = new Map<string, Wallet>()
  private ledger = new Map<string, Map<string, number>>()

  async getOrCreate(ownerId: string) {
    let w = this.wallets.get(ownerId)
    if (!w) {
      w = { ownerId, chain: config.chain, address: fakeKey(`wallet:${ownerId}`), createdAt: nowIso() }
      this.wallets.set(ownerId, w)
      this.ledger.set(ownerId, new Map())
    }
    return w
  }

  async balances(ownerId: string): Promise<Money[]> {
    await this.getOrCreate(ownerId)
    return [...this.ledger.get(ownerId)!].filter(([, v]) => v !== 0).map(([currency, minor]) => ({ currency, minor }))
  }

  async balance(ownerId: string, asset: string) {
    await this.getOrCreate(ownerId)
    return this.ledger.get(ownerId)!.get(asset) ?? 0
  }

  async credit(ownerId: string, amount: Money) {
    await this.getOrCreate(ownerId)
    const l = this.ledger.get(ownerId)!
    l.set(amount.currency, (l.get(amount.currency) ?? 0) + amount.minor)
  }

  async debit(ownerId: string, amount: Money) {
    const have = await this.balance(ownerId, amount.currency)
    if (have < amount.minor) throw new Error(`Insufficient ${amount.currency}`)
    this.ledger.get(ownerId)!.set(amount.currency, have - amount.minor)
  }

  async transfer({ ownerId, to, amount }: { ownerId: string; to: string; amount: Money; memo?: string }) {
    await this.debit(ownerId, amount)
    const recipient = [...this.wallets.values()].find((w) => w.address === to || w.ownerId === to)
    if (recipient) await this.credit(recipient.ownerId, amount)
    return { signature: fakeKey(uid("sig"), 64), gasSponsored: true }
  }
}
