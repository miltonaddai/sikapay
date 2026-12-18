import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { base58, bus, eventLog, fakeKey, fmt, money, toMajor } from "./core.js"

describe("money", () => {
  it("stores integer minor units per asset decimals", () => {
    assert.deepEqual(money("GHS", 12.34), { currency: "GHS", minor: 1234 })
    assert.deepEqual(money("UGX", 5000), { currency: "UGX", minor: 5000 })
    assert.deepEqual(money("USDC", 1.5), { currency: "USDC", minor: 1_500_000 })
    assert.deepEqual(money("NVDAx", 0.12), { currency: "NVDAx", minor: 12_000_000 })
  })

  it("rounds float noise instead of truncating", () => {
    // 0.1 + 0.2 = 0.30000000000000004
    assert.equal(money("GHS", 0.1 + 0.2).minor, 30)
    assert.equal(money("GHS", 1.005).minor, 100) // binary float: 1.00499…, documented rounding behaviour
  })

  it("round-trips through toMajor", () => {
    assert.equal(toMajor(money("KES", 129.5)), 129.5)
    assert.equal(toMajor({ currency: "XOF", minor: 565 }), 565)
  })

  it("rejects unknown assets", () => {
    assert.throws(() => money("DOGE", 1), /Unknown currency/)
  })

  it("formats with at most 2 decimals", () => {
    assert.equal(fmt(money("USDC", 12.819522)), "12.82 USDC")
    assert.equal(fmt(money("XOF", 1000)), "1000 XOF")
  })
})

describe("fake keys", () => {
  it("base58-encodes with the bitcoin alphabet and keeps leading zero bytes", () => {
    assert.equal(base58(Uint8Array.from([0, 0, 1])), "112")
    assert.equal(base58(Buffer.from("hello")), "Cn8eVZg")
  })

  it("is deterministic per seed and looks like a Solana address", () => {
    const a = fakeKey("wallet:m_1")
    assert.equal(a, fakeKey("wallet:m_1"))
    assert.notEqual(a, fakeKey("wallet:m_2"))
    assert.match(a, /^[1-9A-HJ-NP-Za-km-z]{32,44}$/)
  })
})

describe("event bus", () => {
  it("delivers typed events and records them in the log", () => {
    let got: unknown
    bus.onEvent("ramp.settled", (o) => (got = o))
    const order = { id: "ro_1", quoteId: "rq_1", ownerId: "m", pay: money("GHS", 1), receive: money("USDC", 0.06), status: "settled" as const, createdAt: "" }
    bus.emitEvent("ramp.settled", order)
    assert.equal(got, order)
    assert.equal(eventLog[0].type, "ramp.settled")
  })
})
