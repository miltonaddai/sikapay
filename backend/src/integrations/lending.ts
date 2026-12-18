/**
 * Layer 5: Borrowing & lending.
 * Live targets: Kamino (Solana) or Aave (Base) for collateralized loans; our own pool contract
 * for supply. Cashflow underwriting stays ours regardless of protocol.
 */
import { money, toMajor, uid, type Money } from "./core.js"
import { LENDING, USD_PRICES } from "./fixtures.js"
import type { SandboxWallets } from "./wallets.js"

export interface Underwriting {
  /** 300–850, from verified QR cashflow. */
  score: number
  collateralUsd: number
  /** Max new borrow in USDC right now. */
  limit: Money
  reasons: string[]
}

export interface Loan {
  id: string
  ownerId: string
  principal: Money
  aprPct: number
  termDays: number
  dueAt: string
  repaid: Money
  status: "active" | "repaid"
}

export interface LendingProtocol {
  readonly name: string
  pools(): Promise<(typeof LENDING.pools)[number][]>
  supply(input: { ownerId: string; poolId: string; amount: Money }): Promise<{ poolId: string; supplied: Money }>
  withdraw(input: { ownerId: string; poolId: string; amount: Money }): Promise<{ poolId: string; supplied: Money }>
  borrow(input: { ownerId: string; amount: Money; termDays: number; underwriting: Underwriting }): Promise<Loan>
  repay(input: { ownerId: string; loanId: string; amount: Money }): Promise<Loan>
}

/**
 * Cashflow underwriting: pure function over verified sales, so it is easy to test and tune.
 * `sales` are succeeded collections converted to USD.
 */
export function underwrite(input: { salesUsd: { amountUsd: number; at: string }[]; collateral: Money[] }): Underwriting {
  const since = Date.now() - 30 * 86_400_000
  const recent = input.salesUsd.filter((s) => Date.parse(s.at) >= since)
  const volume = recent.reduce((a, s) => a + s.amountUsd, 0)
  const activeDays = new Set(recent.map((s) => s.at.slice(0, 10))).size

  const collateralUsd = input.collateral.reduce((a, m) => a + toMajor(m) * (USD_PRICES[m.currency] ?? 0), 0)
  const score = Math.round(Math.min(850, 300 + Math.min(300, volume / 2) + activeDays * 8 + Math.min(10, recent.length) * 4))
  // Collateral-backed limit plus a small unsecured slice earned by consistent sales.
  const unsecured = Math.min(100, volume * 0.1) * (activeDays >= 5 ? 1 : 0.5)
  const limitUsd = Math.max(0, collateralUsd * LENDING.maxLtv + unsecured)

  return {
    score,
    collateralUsd: +collateralUsd.toFixed(2),
    limit: money("USDC", Math.floor(limitUsd * 100) / 100),
    reasons: [`$${volume.toFixed(2)} verified QR volume (30d)`, `${activeDays} active selling days`, `$${collateralUsd.toFixed(2)} collateral at ${LENDING.maxLtv * 100}% LTV`],
  }
}

/* ---------------------------------------------------------------- sandbox */

export class SandboxLending implements LendingProtocol {
  readonly name = "sandbox"
  private supplied = new Map<string, number>() // `${ownerId}:${poolId}` -> USDC minor
  private loans = new Map<string, Loan>()
  constructor(private wallets: SandboxWallets) {}

  async pools() {
    return LENDING.pools
  }

  async supply({ ownerId, poolId, amount }: { ownerId: string; poolId: string; amount: Money }) {
    if (!LENDING.pools.some((p) => p.id === poolId)) throw new Error("Unknown pool")
    await this.wallets.debit(ownerId, amount)
    const k = `${ownerId}:${poolId}`
    this.supplied.set(k, (this.supplied.get(k) ?? 0) + amount.minor)
    return { poolId, supplied: { currency: "USDC", minor: this.supplied.get(k)! } }
  }

  async withdraw({ ownerId, poolId, amount }: { ownerId: string; poolId: string; amount: Money }) {
    const k = `${ownerId}:${poolId}`
    const have = this.supplied.get(k) ?? 0
    if (have < amount.minor) throw new Error("Withdraw exceeds supplied amount")
    this.supplied.set(k, have - amount.minor)
    await this.wallets.credit(ownerId, amount)
    return { poolId, supplied: { currency: "USDC", minor: have - amount.minor } }
  }

  async borrow({ ownerId, amount, termDays, underwriting }: { ownerId: string; amount: Money; termDays: number; underwriting: Underwriting }) {
    if (amount.minor > underwriting.limit.minor) throw new Error("Amount exceeds borrow limit")
    if ([...this.loans.values()].some((l) => l.ownerId === ownerId && l.status === "active")) throw new Error("Repay the active loan first")
    const loan: Loan = {
      id: uid("loan"), ownerId, principal: amount, aprPct: LENDING.borrowAprPct, termDays,
      dueAt: new Date(Date.now() + termDays * 86_400_000).toISOString(),
      repaid: { currency: "USDC", minor: 0 }, status: "active",
    }
    this.loans.set(loan.id, loan)
    await this.wallets.credit(ownerId, amount)
    return loan
  }

  async repay({ ownerId, loanId, amount }: { ownerId: string; loanId: string; amount: Money }) {
    const loan = this.loans.get(loanId)
    if (!loan || loan.ownerId !== ownerId) throw new Error("Unknown loan")
    const owed = Math.round(loan.principal.minor * (1 + (loan.aprPct / 100) * (loan.termDays / 365))) - loan.repaid.minor
    const pay = Math.min(amount.minor, owed)
    await this.wallets.debit(ownerId, { currency: "USDC", minor: pay })
    loan.repaid.minor += pay
    if (pay >= owed) loan.status = "repaid"
    return loan
  }

  activeLoan(ownerId: string) {
    return [...this.loans.values()].find((l) => l.ownerId === ownerId && l.status === "active")
  }
}
