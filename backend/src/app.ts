import { fakePhone } from "./integrations/fixtures.js"
import express from "express"
import { MARKETS } from "./data.js"
import { integrationsRouter } from "./integrations/routes.js"
import { upsertMerchant } from "./integrations/flows.js"

export const app = express()

app.use(express.json())

// Permissive CORS for local UI development.
app.use((_req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*")
  res.setHeader("Access-Control-Allow-Headers", "Content-Type")
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PATCH,OPTIONS")
  next()
})

// In-memory sandbox state (resets when the server restarts).
interface SandboxMerchant {
  id: string
  businessName: string
  category: string
  country: string
  providerId: string
  phone: string
  autoParkPct: number
  createdAt: string
}

let merchant: SandboxMerchant | null = null
const payments: Record<string, unknown>[] = []
const treasuryEvents: Record<string, unknown>[] = []
const xstockTrades: Record<string, unknown>[] = []
const lendingEvents: Record<string, unknown>[] = []

const id = (p: string) => p + "_" + Math.random().toString(36).slice(2, 10)

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "sikapay-sandbox-api", sandbox: true, markets: MARKETS.length })
})

app.get("/api/markets", (_req, res) => {
  res.json(MARKETS)
})

app.post("/api/sandbox/signup", (req, res) => {
  const b = req.body ?? {}
  merchant = {
    id: id("m"),
    businessName: String(b.businessName ?? "My Market Stall"),
    category: String(b.category ?? "Market Trader"),
    country: String(b.country ?? "GH"),
    providerId: String(b.providerId ?? "mtn-gh"),
    phone: String(b.phone || fakePhone(String(b.country ?? "GH"))),
    autoParkPct: Number(b.autoParkPct ?? 40),
    createdAt: new Date().toISOString(),
  }
  // Register with the integration layers (wallet, rails, USSD menu).
  const market = MARKETS.find((mk) => mk.code === merchant!.country)
  upsertMerchant({
    id: merchant.id, name: merchant.businessName, phone: merchant.phone, railId: merchant.providerId,
    currency: market?.currency ?? "GHS", autoParkPct: merchant.autoParkPct,
  })
  res.status(201).json({ merchant, sandbox: true })
})

app.get("/api/merchant", (_req, res) => {
  res.json({ merchant })
})

app.patch("/api/merchant", (req, res) => {
  if (!merchant) {
    res.status(404).json({ error: "No sandbox merchant signed up yet" })
    return
  }
  merchant = { ...merchant, ...(req.body ?? {}), id: merchant.id }
  res.json({ merchant })
})

app.get("/api/payments", (_req, res) => {
  res.json({ payments })
})

app.post("/api/payments", (req, res) => {
  const payment = { id: id("p"), status: "completed", at: new Date().toISOString(), ...(req.body ?? {}) }
  payments.unshift(payment)
  res.status(201).json(payment)
})

app.get("/api/treasury", (_req, res) => {
  res.json({
    autoParkPct: merchant?.autoParkPct ?? 40,
    fx: Object.fromEntries(MARKETS.map((m) => [m.currency, m.usdRate])),
    assets: [
      { id: "USDC", usdPrice: 1 },
      { id: "USDT", usdPrice: 1 },
      { id: "BTC", usdPrice: 96420 },
      { id: "SOL", usdPrice: 214.6 },
    ],
    events: treasuryEvents,
  })
})

app.post("/api/treasury", (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>
  const event = { id: id("t"), at: new Date().toISOString(), ...body }
  treasuryEvents.unshift(event)
  if (merchant && typeof body.autoParkPct === "number") merchant.autoParkPct = body.autoParkPct
  res.status(201).json(event)
})

app.get("/api/xstocks", (_req, res) => {
  res.json({
    stocks: [
      { symbol: "NVDAx", name: "NVIDIA", price: 182.45 },
      { symbol: "AAPLx", name: "Apple", price: 246.1 },
      { symbol: "SPYx", name: "S&P 500 ETF", price: 612.3 },
      { symbol: "TSLAx", name: "Tesla", price: 341.8 },
      { symbol: "MSFTx", name: "Microsoft", price: 478.55 },
      { symbol: "GLDx", name: "Gold Trust", price: 268.9 },
    ],
    trades: xstockTrades,
  })
})

app.post("/api/xstocks", (req, res) => {
  const trade = { id: id("x"), at: new Date().toISOString(), ...(req.body ?? {}) }
  xstockTrades.unshift(trade)
  res.status(201).json(trade)
})

app.get("/api/lending", (_req, res) => {
  res.json({
    pools: [
      { id: "accra", name: "Accra Produce Pool", apy: 9.4 },
      { id: "nairobi", name: "Nairobi Agro Pool", apy: 11.2 },
      { id: "lagos", name: "Lagos Trade Pool", apy: 13.6 },
    ],
    borrowApr: 18,
    events: lendingEvents,
  })
})

app.post("/api/lending", (req, res) => {
  const event = { id: id("l"), at: new Date().toISOString(), ...(req.body ?? {}) }
  lendingEvents.unshift(event)
  res.status(201).json(event)
})

app.use("/api/integrations", integrationsRouter)

