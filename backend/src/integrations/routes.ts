/**
 * HTTP surface for the integration layers, mounted at /api/integrations.
 * Amounts go in as { amount: <major units>, currency } and come back as Money ({ currency, minor }).
 */
import express, { type NextFunction, type Request, type Response } from "express"
import { eventLog, money } from "./core.js"
import { integrations, status } from "./registry.js"
import { getMerchant, sales, underwriteMerchant, ussdContext } from "./flows.js"
import { handleUssd, SandboxSms } from "./messaging.js"
import { SandboxLending } from "./lending.js"

export const integrationsRouter = express.Router()
integrationsRouter.use(express.urlencoded({ extended: false })) // USSD gateways post form bodies

type Handler = (req: Request, res: Response) => Promise<unknown> | unknown
const h = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res)).then((out) => { if (!res.headersSent && out !== undefined) res.json(out) }).catch(next)
}
const amountFrom = (b: Record<string, unknown>) => money(String(b.currency), Number(b.amount))
const requireMerchant = (id: unknown) => {
  const m = getMerchant(String(id ?? ""))
  if (!m) throw Object.assign(new Error("Unknown merchantId. Sign up via /api/sandbox/signup first."), { status: 404 })
  return m
}

integrationsRouter.get("/", h(() => ({ layers: status(), events: eventLog.slice(0, 20) })))

/* rails ---------------------------------------------------------------- */
integrationsRouter.post("/collections", h(async (req, res) => {
  const b = req.body ?? {}
  const m = requireMerchant(b.merchantId)
  const c = await integrations.rails.collect({
    railId: String(b.railId ?? m.railId), payerPhone: String(b.payerPhone ?? ""), merchantId: m.id,
    amount: money(m.currency, Number(b.amount)), description: b.description, reference: b.reference,
    simulate: b.simulate === undefined ? undefined : String(b.simulate),
  })
  res.status(202).json(c)
}))
integrationsRouter.get("/collections/:id", h(async (req, res) => (await integrations.rails.getCollection(String(req.params.id))) ?? res.status(404).json({ error: "Not found" })))
integrationsRouter.post("/payouts", h(async (req, res) => {
  const b = req.body ?? {}
  const m = requireMerchant(b.merchantId)
  res.status(202).json(await integrations.rails.payout({ railId: String(b.railId ?? m.railId), recipientPhone: String(b.recipientPhone ?? m.phone), amount: money(m.currency, Number(b.amount)), merchantId: m.id, reason: String(b.reason ?? "Payout"), reference: b.reference }))
}))
/** Providers call this. In the sandbox you can POST { kind, id, status } to force an outcome. */
integrationsRouter.post("/webhooks/rails", h(async (req) => ({ ok: true, updated: await integrations.rails.handleWebhook(req.body) })))
integrationsRouter.get("/sales", h((req) => sales.filter((s) => !req.query.merchantId || s.merchantId === req.query.merchantId)))

/* messaging ------------------------------------------------------------ */
integrationsRouter.post("/ussd", h(async (req, res) => {
  const b = req.body ?? {}
  const reply = await handleUssd({ sessionId: String(b.sessionId ?? ""), phoneNumber: String(b.phoneNumber ?? ""), serviceCode: String(b.serviceCode ?? ""), text: String(b.text ?? "") }, ussdContext)
  res.type("text/plain").send(reply)
}))
integrationsRouter.get("/sms/outbox", h(() => (integrations.sms instanceof SandboxSms ? integrations.sms.outbox : [])))

/* ramp ----------------------------------------------------------------- */
integrationsRouter.post("/ramp/quote", h((req) => integrations.ramp.quote({ pay: amountFrom(req.body), to: String(req.body.to ?? "USDC") })))
integrationsRouter.post("/ramp/execute", h((req) => integrations.ramp.execute(String(req.body.quoteId), requireMerchant(req.body.merchantId).id)))

/* wallets -------------------------------------------------------------- */
integrationsRouter.get("/wallets/:merchantId", h(async (req) => {
  const m = requireMerchant(req.params.merchantId)
  return { wallet: await integrations.wallets.getOrCreate(m.id), balances: await integrations.wallets.balances(m.id) }
}))

/* xstocks -------------------------------------------------------------- */
integrationsRouter.get("/xstocks", h(() => integrations.xstocks.list()))
integrationsRouter.post("/xstocks/quote", h((req) => {
  const b = req.body ?? {}
  const side = b.side === "sell" ? "sell" : "buy"
  return integrations.xstocks.quote({ symbol: String(b.symbol), side, amount: money(side === "buy" ? "USDC" : String(b.symbol), Number(b.amount)) })
}))
integrationsRouter.post("/xstocks/execute", h((req) => integrations.xstocks.execute(String(req.body.quoteId), requireMerchant(req.body.merchantId).id)))

/* lending -------------------------------------------------------------- */
integrationsRouter.get("/lending/pools", h(() => integrations.lending.pools()))
integrationsRouter.get("/lending/underwrite/:merchantId", h((req) => underwriteMerchant(requireMerchant(req.params.merchantId).id)))
integrationsRouter.post("/lending/borrow", h(async (req) => {
  const m = requireMerchant(req.body.merchantId)
  return integrations.lending.borrow({ ownerId: m.id, amount: money("USDC", Number(req.body.amount)), termDays: Number(req.body.termDays ?? 30), underwriting: await underwriteMerchant(m.id) })
}))
integrationsRouter.post("/lending/repay", h((req) => {
  const m = requireMerchant(req.body.merchantId)
  const lending = integrations.lending
  const loanId = String(req.body.loanId ?? (lending instanceof SandboxLending ? lending.activeLoan(m.id)?.id : ""))
  return lending.repay({ ownerId: m.id, loanId, amount: money("USDC", Number(req.body.amount)) })
}))
integrationsRouter.post("/lending/supply", h((req) => integrations.lending.supply({ ownerId: requireMerchant(req.body.merchantId).id, poolId: String(req.body.poolId), amount: money("USDC", Number(req.body.amount)) })))
integrationsRouter.post("/lending/withdraw", h((req) => integrations.lending.withdraw({ ownerId: requireMerchant(req.body.merchantId).id, poolId: String(req.body.poolId), amount: money("USDC", Number(req.body.amount)) })))

/* errors --------------------------------------------------------------- */
integrationsRouter.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
  res.status(err.status ?? 400).json({ error: err.message })
})
