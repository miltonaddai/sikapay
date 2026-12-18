import { afterEach, describe, it, mock } from "node:test"
import assert from "node:assert/strict"
import { money } from "./core.js"
import { FX_MID, RAMP_PRICING } from "./fixtures.js"
import { SandboxRamp } from "./ramp.js"

const spread = RAMP_PRICING.spreadBps / 10_000
const fee = RAMP_PRICING.feeBps / 10_000

describe("SandboxRamp", () => {
  afterEach(() => mock.timers.reset())

  it("on-ramp: charges the fee in local currency and gives the worse side of the spread", async () => {
    const ramp = new SandboxRamp()
    const q = await ramp.quote({ pay: money("GHS", 500), to: "USDC" })
    const rate = FX_MID.GHS * (1 + spread)
    assert.equal(q.side, "on")
    assert.equal(q.rate, rate)
    assert.deepEqual(q.fee, money("GHS", 500 * fee))
    assert.deepEqual(q.receive, money("USDC", (500 - 500 * fee) / rate))
    // Sanity: you always get less than the mid-rate conversion.
    assert.ok(q.receive.minor < money("USDC", 500 / FX_MID.GHS).minor)
  })

  it("off-ramp: USDC to local at mid minus spread", async () => {
    const q = await new SandboxRamp().quote({ pay: money("USDC", 10), to: "KES" })
    assert.equal(q.side, "off")
    assert.deepEqual(q.receive, money("KES", (10 - 10 * fee) * FX_MID.KES * (1 - spread)))
  })

  it("handles zero-decimal currencies", async () => {
    const q = await new SandboxRamp().quote({ pay: money("UGX", 36_800), to: "USDC" })
    assert.ok(q.receive.minor > 9_000_000 && q.receive.minor < 10_000_000)
  })

  it("only converts between local currency and USDC", async () => {
    const ramp = new SandboxRamp()
    await assert.rejects(ramp.quote({ pay: money("GHS", 1), to: "KES" }), /local currency and USDC/)
    await assert.rejects(ramp.quote({ pay: money("SOL", 1), to: "USDC" }), /No ramp liquidity/)
  })

  it("executes a quote once and emits the settled order", async () => {
    const ramp = new SandboxRamp()
    const q = await ramp.quote({ pay: money("GHS", 100), to: "USDC" })
    const order = await ramp.execute(q.id, "m_1")
    assert.equal(order.status, "settled")
    assert.deepEqual(order.receive, q.receive)
    await assert.rejects(ramp.execute(q.id, "m_1"), /Unknown quote/)
  })

  it("refuses an expired quote", async () => {
    mock.timers.enable({ apis: ["Date"], now: Date.now() })
    const ramp = new SandboxRamp()
    const q = await ramp.quote({ pay: money("GHS", 100), to: "USDC" })
    mock.timers.tick((RAMP_PRICING.quoteTtlSec + 1) * 1000)
    await assert.rejects(ramp.execute(q.id, "m_1"), /expired/)
  })
})
