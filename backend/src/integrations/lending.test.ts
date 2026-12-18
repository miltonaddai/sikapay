import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { money } from "./core.js"
import { LENDING } from "./fixtures.js"
import { SandboxLending, underwrite } from "./lending.js"
import { SandboxWallets } from "./wallets.js"

const daysAgo = (d: number) => new Date(Date.now() - d * 86_400_000).toISOString()

describe("underwrite", () => {
  it("gives the floor score and no limit with no history", () => {
    const u = underwrite({ salesUsd: [], collateral: [] })
    assert.equal(u.score, 300)
    assert.equal(u.limit.minor, 0)
  })

  it("scores recent volume, active days and sale count", () => {
    // 10 sales of $20 spread over 5 distinct days, plus $100 USDC collateral.
    const salesUsd = Array.from({ length: 10 }, (_, i) => ({ amountUsd: 20, at: daysAgo(i % 5) }))
    const u = underwrite({ salesUsd, collateral: [money("USDC", 100)] })
    // 300 + min(300, 200/2) + 5 days * 8 + min(10, 10) * 4
    assert.equal(u.score, 480)
    // 100 * 50% LTV + min(100, 200 * 10%) unsecured (full, since >= 5 active days)
    assert.deepEqual(u.limit, money("USDC", 100 * LENDING.maxLtv + 20))
    assert.equal(u.collateralUsd, 100)
  })

  it("ignores sales older than 30 days and halves unsecured credit for few active days", () => {
    const u = underwrite({ salesUsd: [{ amountUsd: 100, at: daysAgo(1) }, { amountUsd: 5000, at: daysAgo(45) }], collateral: [] })
    assert.deepEqual(u.limit, money("USDC", 10 * 0.5))
    assert.match(u.reasons[0], /\$100\.00/)
  })

  it("values xStock collateral at fixture prices and caps the score at 850", () => {
    const salesUsd = Array.from({ length: 60 }, (_, i) => ({ amountUsd: 50, at: daysAgo(i % 30) }))
    const u = underwrite({ salesUsd, collateral: [money("NVDAx", 1)] })
    assert.equal(u.score, 850)
    assert.ok(u.collateralUsd > 180)
  })
})

describe("SandboxLending", () => {
  const setup = () => {
    const w = new SandboxWallets()
    return { w, l: new SandboxLending(w) }
  }
  const limit = (usdc: number) => ({ score: 700, collateralUsd: 0, limit: money("USDC", usdc), reasons: [] })

  it("borrows within the limit and credits the wallet", async () => {
    const { w, l } = setup()
    const loan = await l.borrow({ ownerId: "m_1", amount: money("USDC", 50), termDays: 30, underwriting: limit(80) })
    assert.equal(loan.status, "active")
    assert.equal(loan.aprPct, LENDING.borrowAprPct)
    assert.deepEqual(await w.balances("m_1"), [money("USDC", 50)])
  })

  it("refuses over-limit and a second active loan", async () => {
    const { l } = setup()
    await assert.rejects(l.borrow({ ownerId: "m_1", amount: money("USDC", 81), termDays: 30, underwriting: limit(80) }), /exceeds borrow limit/)
    await l.borrow({ ownerId: "m_1", amount: money("USDC", 10), termDays: 30, underwriting: limit(80) })
    await assert.rejects(l.borrow({ ownerId: "m_1", amount: money("USDC", 10), termDays: 30, underwriting: limit(80) }), /Repay the active loan/)
  })

  it("repays principal plus simple interest, and never takes more than owed", async () => {
    const { w, l } = setup()
    const loan = await l.borrow({ ownerId: "m_1", amount: money("USDC", 50), termDays: 30, underwriting: limit(80) })
    await w.credit("m_1", money("USDC", 5)) // enough to cover interest
    const owed = Math.round(50_000_000 * (1 + (LENDING.borrowAprPct / 100) * (30 / 365)))

    const partial = await l.repay({ ownerId: "m_1", loanId: loan.id, amount: money("USDC", 20) })
    assert.equal(partial.status, "active")
    const done = await l.repay({ ownerId: "m_1", loanId: loan.id, amount: money("USDC", 1000) })
    assert.equal(done.status, "repaid")
    assert.equal(done.repaid.minor, owed)
    assert.deepEqual(await w.balances("m_1"), [{ currency: "USDC", minor: 55_000_000 - owed }])
    assert.equal(l.activeLoan("m_1"), undefined)
  })

  it("supplies to and withdraws from a pool", async () => {
    const { w, l } = setup()
    await w.credit("m_1", money("USDC", 30))
    assert.deepEqual((await l.supply({ ownerId: "m_1", poolId: "accra", amount: money("USDC", 25) })).supplied, money("USDC", 25))
    await assert.rejects(l.withdraw({ ownerId: "m_1", poolId: "accra", amount: money("USDC", 26) }), /exceeds supplied/)
    await l.withdraw({ ownerId: "m_1", poolId: "accra", amount: money("USDC", 10) })
    assert.deepEqual(await w.balances("m_1"), [money("USDC", 15)])
    await assert.rejects(l.supply({ ownerId: "m_1", poolId: "nope", amount: money("USDC", 1) }), /Unknown pool/)
  })
})
