// The only phone number used is the FAKE sandbox number: area code + FAKE_PHONE (see fixtures fakePhone).
import { describe, it } from "node:test"
import assert from "node:assert/strict"
import { fakePhone } from "./fixtures.js"
import { handleUssd, SandboxSms, type UssdContext } from "./messaging.js"

const PHONE = fakePhone()
/** USSD paths are "*"-joined input, so the payer number is typed without spaces. */
const TYPED = PHONE.replace(/\s/g, "")

function fakeCtx() {
  const calls: unknown[][] = []
  const merchant = { id: "m_1", name: "Demo Produce", railId: "mtn-gh", currency: "GHS", autoParkPct: 40 }
  const ctx: UssdContext = {
    merchantFor: (phone) => (phone === PHONE ? merchant : undefined),
    balanceText: async () => "Today: 0.00 GHS",
    requestPayment: async (...args) => (calls.push(["pay", ...args]), "Request sent"),
    setAutoPark: (...args) => void calls.push(["park", ...args]),
    recentSalesText: () => "No sales yet.",
  }
  return { ctx, calls }
}
const ussd = (text: string, ctx: UssdContext, phoneNumber = PHONE) => handleUssd({ sessionId: "s", phoneNumber, serviceCode: "*384#", text }, ctx)

describe("USSD menu", () => {
  it("rejects numbers without a merchant account", async () => {
    assert.match(await ussd("", fakeCtx().ctx, ""), /^END .*no SikaPay merchant/)
  })

  it("shows the main menu with the current auto-park %", async () => {
    const r = await ussd("", fakeCtx().ctx)
    assert.match(r, /^CON SikaPay · Demo Produce/)
    assert.match(r, /3\. Auto-park \(40%\)/)
  })

  it("walks the request-payment flow step by step", async () => {
    const { ctx, calls } = fakeCtx()
    assert.equal(await ussd("2", ctx), "CON Customer phone number:")
    assert.equal(await ussd(`2*${TYPED}`, ctx), "CON Amount in GHS:")
    assert.equal(await ussd(`2*${TYPED}*50`, ctx), "END Request sent")
    assert.deepEqual(calls, [["pay", "m_1", TYPED, 50]])
  })

  it("rejects a bad amount without charging", async () => {
    const { ctx, calls } = fakeCtx()
    assert.equal(await ussd(`2*${TYPED}*abc`, ctx), "END Invalid amount.")
    assert.equal(await ussd(`2*${TYPED}*0`, ctx), "END Invalid amount.")
    assert.equal(calls.length, 0)
  })

  it("sets auto-park from a fixed list", async () => {
    const { ctx, calls } = fakeCtx()
    assert.match(await ussd("3", ctx), /^CON Auto-park/)
    assert.equal(await ussd("3*3", ctx), "END Auto-park set to 50%.")
    assert.equal(await ussd("3*9", ctx), "END Invalid choice.")
    assert.deepEqual(calls, [["park", "m_1", 50]])
  })

  it("answers balance, recent sales and unknown options", async () => {
    const { ctx } = fakeCtx()
    assert.equal(await ussd("1", ctx), "END Today: 0.00 GHS")
    assert.equal(await ussd("4", ctx), "END No sales yet.")
    assert.equal(await ussd("7", ctx), "END Invalid choice.")
  })
})

describe("SandboxSms", () => {
  it("writes newest-first to the outbox and truncates to one SMS", async () => {
    const sms = new SandboxSms()
    await sms.send(PHONE, "first")
    await sms.send(PHONE, "x".repeat(200))
    assert.equal(sms.outbox.length, 2)
    assert.equal(sms.outbox[0].text.length, 160)
    assert.equal(sms.outbox[1].text, "first")
  })
})
