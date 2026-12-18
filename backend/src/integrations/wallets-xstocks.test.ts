import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { money } from "./core.js"
import { SandboxWallets } from "./wallets.js"
import { SandboxXStocks } from "./xstocks.js"

describe("SandboxWallets", () => {
  it("creates one stable wallet per owner", async () => {
    const w = new SandboxWallets()
    const a = await w.getOrCreate("m_1")
    assert.equal((await w.getOrCreate("m_1")).address, a.address)
    assert.equal(a.chain, "solana-devnet")
    assert.deepEqual(await w.balances("m_1"), [])
  })

  it("credits, debits and refuses overdrafts", async () => {
    const w = new SandboxWallets()
    await w.credit("m_1", money("USDC", 10))
    await w.debit("m_1", money("USDC", 4))
    assert.deepEqual(await w.balances("m_1"), [money("USDC", 6)])
    await assert.rejects(w.debit("m_1", money("USDC", 7)), /Insufficient USDC/)
    await assert.rejects(w.debit("m_1", money("SOL", 1)), /Insufficient SOL/)
  })

  it("transfers between wallets with sponsored gas", async () => {
    const w = new SandboxWallets()
    const bob = await w.getOrCreate("bob")
    await w.credit("alice", money("USDC", 5))
    const r = await w.transfer({ ownerId: "alice", to: bob.address, amount: money("USDC", 2) })
    assert.equal(r.gasSponsored, true)
    assert.ok(r.signature.length > 40)
    assert.deepEqual(await w.balances("alice"), [money("USDC", 3)])
    assert.deepEqual(await w.balances("bob"), [money("USDC", 2)])
  })
})

describe("SandboxXStocks", () => {
  const setup = async (usdc = 100) => {
    const w = new SandboxWallets()
    await w.credit("m_1", money("USDC", usdc))
    return { w, x: new SandboxXStocks(w) }
  }

  it("lists every xStock with a positive price", async () => {
    const { x } = await setup()
    const list = await x.list()
    assert.equal(list.length, 6)
    assert.ok(list.every((s) => s.priceUsd > 0))
  })

  it("buys fractional shares with USDC, net of slippage", async () => {
    const { w, x } = await setup()
    const q = await x.quote({ symbol: "NVDAx", side: "buy", amount: money("USDC", 10) })
    assert.deepEqual(q.route, ["USDC", "NVDAx"])
    assert.deepEqual(q.receive, money("NVDAx", (10 / q.priceUsd) * (1 - q.slippageBps / 10_000)))
    const order = await x.execute(q.id, "m_1")
    assert.equal(order.status, "filled")
    const bal = Object.fromEntries((await w.balances("m_1")).map((b) => [b.currency, b.minor]))
    assert.equal(bal.USDC, money("USDC", 90).minor)
    assert.equal(bal.NVDAx, q.receive.minor)
  })

  it("sells back to USDC", async () => {
    const { w, x } = await setup()
    await x.execute((await x.quote({ symbol: "SPYx", side: "buy", amount: money("USDC", 50) })).id, "m_1")
    const shares = (await w.balances("m_1")).find((b) => b.currency === "SPYx")!
    const sell = await x.quote({ symbol: "SPYx", side: "sell", amount: shares })
    await x.execute(sell.id, "m_1")
    const usdc = (await w.balances("m_1")).find((b) => b.currency === "USDC")!
    assert.ok(usdc.minor < money("USDC", 100).minor, "round trip costs slippage")
    assert.ok(usdc.minor > money("USDC", 99).minor)
  })

  it("rejects bad input and overspending", async () => {
    const { x } = await setup(5)
    await assert.rejects(x.quote({ symbol: "XYZx", side: "buy", amount: money("USDC", 1) }), /Unknown xStock/)
    await assert.rejects(x.quote({ symbol: "NVDAx", side: "buy", amount: money("GHS", 1) }), /Buy with USDC/)
    await assert.rejects(x.quote({ symbol: "NVDAx", side: "sell", amount: money("USDC", 1) }), /must be in NVDAx/)
    const q = await x.quote({ symbol: "NVDAx", side: "buy", amount: money("USDC", 10) })
    await assert.rejects(x.execute(q.id, "m_1"), /Insufficient USDC/)
  })
})
