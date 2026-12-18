// All MoMo phone numbers in this file are FAKE test numbers, not real people's.
import { before, describe, it } from "node:test"
import assert from "node:assert/strict"
import { once } from "node:events"
import { bus, money } from "./core.js"
import { config } from "./config.js"
import { SandboxRail, type Collection } from "./rails.js"

/** Resolves with the next collection.updated event for this id. */
async function settled(id: string): Promise<Collection> {
  for (;;) {
    const [c] = (await once(bus, "collection.updated")) as [Collection]
    if (c.id === id) return c
  }
}

const req = (payerPhone: string, extra: object = {}) => ({ railId: "mtn-gh", payerPhone, amount: money("GHS", 50), merchantId: "m_1", ...extra })

describe("SandboxRail", () => {
  before(() => (config.sandbox.settleMs = 5))

  it("starts pending with a payer prompt and the aggregator route", async () => {
    const c = await new SandboxRail().collect(req("0201112233"))
    assert.equal(c.status, "pending")
    assert.equal(c.via, "hubtel")
    assert.match(c.payerPrompt, /Approve/)
    assert.match(c.providerRef!, /^SBX/)
  })

  it("settles via a simulated webhook", async () => {
    const rail = new SandboxRail()
    const c = await rail.collect(req("0201112233"))
    const done = await settled(c.id)
    assert.equal(done.status, "succeeded")
    assert.equal((await rail.getCollection(c.id))?.status, "succeeded")
  })

  it("uses STK push wording for M-Pesa", async () => {
    const c = await new SandboxRail().collect({ ...req("0712345678"), railId: "mpesa-ke", amount: money("KES", 100) })
    assert.equal(c.via, "daraja")
    assert.match(c.payerPrompt, /M-Pesa PIN/)
  })

  for (const [suffix, status, reason] of [
    ["0000", "failed", "INSUFFICIENT_FUNDS"],
    ["1111", "failed", "PAYER_DECLINED"],
    ["2222", "expired", "APPROVAL_TIMEOUT"],
  ] as const) {
    it(`test payer ending ${suffix} -> ${status}`, async () => {
      const c = await new SandboxRail().collect(req(`+233 20 000 ${suffix}`))
      const done = await settled(c.id)
      assert.equal(done.status, status)
      assert.equal(done.failureReason, reason)
    })
  }

  it("is idempotent on reference", async () => {
    const rail = new SandboxRail()
    const a = await rail.collect(req("0201112233", { reference: "order-42" }))
    const b = await rail.collect(req("0201112233", { reference: "order-42" }))
    assert.equal(a.id, b.id)
  })

  it("validates rail, currency and amount", async () => {
    const rail = new SandboxRail()
    await assert.rejects(rail.collect({ ...req("02"), railId: "nope" }), /Unknown rail/)
    await assert.rejects(rail.collect({ ...req("02"), amount: money("KES", 5) }), /collects GHS/)
    await assert.rejects(rail.collect({ ...req("02"), amount: money("GHS", 0) }), /positive/)
  })

  it("ignores webhooks for already-final collections", async () => {
    const rail = new SandboxRail()
    const c = await rail.collect(req("0201112233"))
    await settled(c.id)
    await rail.handleWebhook({ kind: "collection", id: c.id, status: "failed" })
    assert.equal((await rail.getCollection(c.id))?.status, "succeeded")
    assert.equal(await rail.handleWebhook({ kind: "bogus" }), undefined)
  })

  it("pays out", async () => {
    const p = await new SandboxRail().payout({ railId: "mtn-gh", recipientPhone: "0244123456", amount: money("GHS", 10), merchantId: "m_1", reason: "Loan" })
    assert.equal(p.status, "pending")
    const [done] = await once(bus, "payout.updated")
    assert.equal(done.status, "succeeded")
  })
})
