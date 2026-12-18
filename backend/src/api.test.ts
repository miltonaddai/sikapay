// End-to-end over HTTP: signup -> MoMo collection -> webhook -> auto-park -> wallet / SMS / USSD / lending.
// The only phone number used is the FAKE sandbox number: area code + FAKE_PHONE (see fixtures fakePhone).
import { after, before, describe, it } from "node:test"
import assert from "node:assert/strict"
import type { Server } from "node:http"
import type { AddressInfo } from "node:net"
import { app } from "./app.js"
import { config } from "./integrations/config.js"
import { AREA_CODES, FX_MID, RAIL_ROUTES, RAMP_PRICING, fakePhone } from "./integrations/fixtures.js"
import { MARKETS as FRONTEND_MARKETS } from "../../frontend/src/data/markets.js"

let server: Server
let base = ""
const PHONE = fakePhone("GH")

async function api<T = any>(path: string, init?: { method?: string; body?: unknown; form?: Record<string, string> }) {
  const res = await fetch(base + path, {
    method: init?.method ?? (init?.body || init?.form ? "POST" : "GET"),
    headers: init?.form ? { "Content-Type": "application/x-www-form-urlencoded" } : { "Content-Type": "application/json" },
    body: init?.form ? new URLSearchParams(init.form) : init?.body ? JSON.stringify(init.body) : undefined,
  })
  const text = await res.text()
  let data: T
  try { data = JSON.parse(text) } catch { data = text as T }
  return { status: res.status, data }
}

const until = async (check: () => Promise<boolean>, ms = 2000) => {
  const end = Date.now() + ms
  while (Date.now() < end) { if (await check()) return; await new Promise((r) => setTimeout(r, 10)) }
  throw new Error("timed out waiting for condition")
}

async function signup(autoParkPct = 40) {
  const { data } = await api("/api/sandbox/signup", { body: { businessName: "Demo Produce", country: "GH", providerId: "mtn-gh", phone: PHONE, autoParkPct } })
  return data.merchant.id as string
}

before(async () => {
  config.sandbox.settleMs = 5
  server = app.listen(0)
  await new Promise((r) => server.once("listening", r))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})
after(() => new Promise<void>((r) => server.close(() => r())))

describe("API", () => {
  it("reports health and that every layer is on the sandbox", async () => {
    assert.equal((await api("/api/health")).data.ok, true)
    const { data } = await api("/api/integrations")
    for (const layer of Object.values<{ provider: string }>(data.layers)) assert.equal(layer.provider, "sandbox")
  })

  it("a paid sale auto-parks into USDC and sends receipts", async () => {
    const id = await signup(40)
    const { status, data: col } = await api("/api/integrations/collections", { body: { merchantId: id, payerPhone: PHONE, amount: 500 } })
    assert.equal(status, 202)
    assert.equal(col.status, "pending")

    await until(async () => (await api(`/api/integrations/collections/${col.id}`)).data.status === "succeeded")
    await until(async () => (await api(`/api/integrations/wallets/${id}`)).data.balances.length > 0)

    // 40% of ₵500 = ₵200 -> fee -> USDC at mid + spread
    const park = 200
    const expected = Math.round(((park - park * (RAMP_PRICING.feeBps / 10_000)) / (FX_MID.GHS * (1 + RAMP_PRICING.spreadBps / 10_000))) * 1e6)
    const { data: wallet } = await api(`/api/integrations/wallets/${id}`)
    assert.deepEqual(wallet.balances, [{ currency: "USDC", minor: expected }])

    const { data: sales } = await api(`/api/integrations/sales?merchantId=${id}`)
    assert.equal(sales.length, 1)
    assert.equal(sales[0].parked.minor, expected)

    const { data: outbox } = await api("/api/integrations/sms/outbox")
    assert.ok(outbox.some((m: any) => m.to === PHONE && /you paid 500\.00 GHS/.test(m.text)))
    assert.ok(outbox.some((m: any) => m.to === PHONE && /12\.82 USDC saved/.test(m.text)))
  })

  it("a declined payment records no sale and parks nothing", async () => {
    const id = await signup()
    const { data: col } = await api("/api/integrations/collections", { body: { merchantId: id, payerPhone: PHONE, amount: 50, simulate: "insufficient_funds" } })
    await until(async () => (await api(`/api/integrations/collections/${col.id}`)).data.status !== "pending")
    const { data } = await api(`/api/integrations/collections/${col.id}`)
    assert.equal(data.status, "failed")
    assert.equal(data.failureReason, "INSUFFICIENT_FUNDS")
    assert.deepEqual((await api(`/api/integrations/sales?merchantId=${id}`)).data, [])
    assert.deepEqual((await api(`/api/integrations/wallets/${id}`)).data.balances, [])
  })

  it("with auto-park at 0% the sale is recorded but nothing converts", async () => {
    const id = await signup(0)
    const { data: col } = await api("/api/integrations/collections", { body: { merchantId: id, payerPhone: PHONE, amount: 20 } })
    await until(async () => (await api(`/api/integrations/sales?merchantId=${id}`)).data.length === 1)
    assert.equal((await api(`/api/integrations/sales?merchantId=${id}`)).data[0].collectionId, col.id)
    assert.deepEqual((await api(`/api/integrations/wallets/${id}`)).data.balances, [])
  })

  it("serves the USSD menu as plain text to form posts", async () => {
    await signup()
    const { data: menu } = await api("/api/integrations/ussd", { form: { sessionId: "s1", phoneNumber: PHONE, serviceCode: "*384#", text: "" } })
    assert.match(menu, /^CON SikaPay · Demo Produce/)
    const { data: reqd } = await api("/api/integrations/ussd", { form: { sessionId: "s1", phoneNumber: PHONE, serviceCode: "*384#", text: `2*${PHONE.replace(/\s/g, "")}*25` } })
    assert.match(reqd, new RegExp(`^END Request sent to ${PHONE.replace(/\s/g, "")} for 25\\.00 GHS`))
  })

  it("quotes and fills an xStock buy from parked USDC", async () => {
    const id = await signup(100)
    await api("/api/integrations/collections", { body: { merchantId: id, payerPhone: PHONE, amount: 400 } })
    await until(async () => (await api(`/api/integrations/wallets/${id}`)).data.balances.length > 0)
    const { data: q } = await api("/api/integrations/xstocks/quote", { body: { symbol: "NVDAx", side: "buy", amount: 10 } })
    const { status, data: order } = await api("/api/integrations/xstocks/execute", { body: { quoteId: q.id, merchantId: id } })
    assert.equal(status, 200)
    assert.equal(order.status, "filled")
    const { data: w } = await api(`/api/integrations/wallets/${id}`)
    assert.ok(w.balances.some((b: any) => b.currency === "NVDAx" && b.minor === q.receive.minor))
  })

  it("underwrites from verified sales and enforces the limit on borrow", async () => {
    const id = await signup(100)
    await api("/api/integrations/collections", { body: { merchantId: id, payerPhone: PHONE, amount: 400 } })
    await until(async () => (await api(`/api/integrations/wallets/${id}`)).data.balances.length > 0)
    const { data: u } = await api(`/api/integrations/lending/underwrite/${id}`)
    assert.ok(u.score > 300)
    assert.ok(u.limit.minor > 0)

    const over = await api("/api/integrations/lending/borrow", { body: { merchantId: id, amount: u.limit.minor / 1e6 + 1 } })
    assert.equal(over.status, 400)
    assert.match(over.data.error, /exceeds borrow limit/)
    const ok = await api("/api/integrations/lending/borrow", { body: { merchantId: id, amount: 5, termDays: 30 } })
    assert.equal(ok.data.status, "active")
    const repaid = await api("/api/integrations/lending/repay", { body: { merchantId: id, amount: 100 } })
    assert.equal(repaid.data.status, "repaid")
  })

  it("returns 404 for an unknown merchant and 400 for bad input", async () => {
    const missing = await api("/api/integrations/collections", { body: { merchantId: "m_nope", payerPhone: PHONE, amount: 5 } })
    assert.equal(missing.status, 404)
    const id = await signup()
    const bad = await api("/api/integrations/collections", { body: { merchantId: id, payerPhone: PHONE, amount: -5 } })
    assert.equal(bad.status, 400)
  })
})

describe("frontend/backend data stay in sync", () => {
  it("every rail the signup screen offers has a backend route with the same currency", () => {
    for (const market of FRONTEND_MARKETS) {
      for (const p of market.providers) {
        const route = RAIL_ROUTES[p.id]
        assert.ok(route, `backend has no RAIL_ROUTES entry for ${p.id}`)
        assert.equal(route.currency, market.currency, p.id)
        assert.equal(route.country, market.code, p.id)
      }
    }
  })

  it("uses the same mobile area codes for the FAKE numbers", () => {
    for (const m of FRONTEND_MARKETS) assert.equal(AREA_CODES[m.code], m.areaCode, m.code)
  })

  it("uses the same FX reference rates", () => {
    for (const m of FRONTEND_MARKETS) assert.equal(FX_MID[m.currency], m.usdRate, m.currency)
  })
})
