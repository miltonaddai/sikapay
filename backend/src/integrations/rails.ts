/**
 * Layer 1: Mobile Money rails (collections + payouts).
 * Live targets: Hubtel, Paystack, Flutterwave, MTN MoMo Open API, Safaricom Daraja.
 */
import { bus, nowIso, uid, type Money } from "./core.js"
import { config } from "./config.js"
import { RAIL_ROUTES, TEST_SCENARIOS } from "./fixtures.js"

export type RailStatus = "pending" | "succeeded" | "failed" | "expired"

export interface CollectionRequest {
  /** Local rail id, e.g. "mtn-gh", "mpesa-ke" (see fixtures RAIL_ROUTES). */
  railId: string
  payerPhone: string
  amount: Money
  merchantId: string
  /** Free-form label shown on the payer's prompt and the receipt. */
  description?: string
  /** Our idempotency key; reuse it to safely retry. */
  reference?: string
  /** Sandbox only: force an outcome (see fixtures TEST_SCENARIOS). Live adapters ignore it. */
  simulate?: string
}

export interface Collection extends Required<Omit<CollectionRequest, "description" | "simulate">> {
  id: string
  description: string
  status: RailStatus
  /** Which aggregator carries it (hubtel, daraja…). */
  via: string
  /** What the payer sees: "Approve on your phone" / USSD string / STK push. */
  payerPrompt: string
  failureReason?: string
  providerRef?: string
  createdAt: string
  updatedAt: string
}

export interface PayoutRequest {
  railId: string
  recipientPhone: string
  amount: Money
  merchantId: string
  reason: string
  reference?: string
}

export interface Payout extends Required<PayoutRequest> {
  id: string
  status: RailStatus
  via: string
  createdAt: string
  updatedAt: string
}

export interface PaymentRail {
  readonly name: string
  collect(req: CollectionRequest): Promise<Collection>
  payout(req: PayoutRequest): Promise<Payout>
  getCollection(id: string): Promise<Collection | undefined>
  /** Turn a provider webhook body into our normalized update (and emit it). */
  handleWebhook(body: unknown): Promise<Collection | Payout | undefined>
}

/* ---------------------------------------------------------------- sandbox */

export class SandboxRail implements PaymentRail {
  readonly name = "sandbox"
  private collections = new Map<string, Collection>()
  private payouts = new Map<string, Payout>()
  private byRef = new Map<string, string>()

  async collect(req: CollectionRequest): Promise<Collection> {
    const route = RAIL_ROUTES[req.railId]
    if (!route) throw new Error(`Unknown rail ${req.railId}`)
    if (route.currency !== req.amount.currency) throw new Error(`${req.railId} collects ${route.currency}, got ${req.amount.currency}`)
    if (req.amount.minor <= 0) throw new Error("Amount must be positive")

    const reference = req.reference ?? uid("ref")
    const existing = this.byRef.get(reference)
    if (existing) return this.collections.get(existing)!

    const { simulate, ...rest } = req
    const c: Collection = {
      ...rest,
      reference,
      description: req.description ?? "SikaPay payment",
      id: uid("col"),
      status: "pending",
      via: route.via,
      payerPrompt: route.flow === "stk-push" ? "Enter your M-Pesa PIN on the prompt" : route.flow === "ussd-push" ? "Approve the prompt on your phone" : "Complete the transfer in your app",
      providerRef: `SBX${Date.now().toString(36).toUpperCase()}`,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    }
    this.collections.set(c.id, c)
    this.byRef.set(reference, c.id)

    // Simulate the provider calling our webhook once the payer acts.
    const scenario = simulate ? TEST_SCENARIOS[simulate] : undefined
    setTimeout(() => {
      void this.handleWebhook({ kind: "collection", id: c.id, status: scenario?.outcome ?? "succeeded", reason: scenario?.reason })
    }, config.sandbox.settleMs)
    return c
  }

  async payout(req: PayoutRequest): Promise<Payout> {
    const route = RAIL_ROUTES[req.railId]
    if (!route) throw new Error(`Unknown rail ${req.railId}`)
    const p: Payout = { ...req, reference: req.reference ?? uid("ref"), id: uid("pay"), status: "pending", via: route.via, createdAt: nowIso(), updatedAt: nowIso() }
    this.payouts.set(p.id, p)
    setTimeout(() => void this.handleWebhook({ kind: "payout", id: p.id, status: "succeeded" }), config.sandbox.settleMs)
    return p
  }

  async getCollection(id: string) {
    return this.collections.get(id)
  }

  /** Sandbox webhook shape: { kind, id, status, reason? }. Live adapters verify signatures here. */
  async handleWebhook(body: unknown) {
    const b = body as { kind?: string; id?: string; status?: RailStatus; reason?: string }
    if (b.kind === "collection") {
      const c = this.collections.get(b.id ?? "")
      if (!c || c.status !== "pending") return c
      Object.assign(c, { status: b.status ?? "succeeded", failureReason: b.reason, updatedAt: nowIso() })
      bus.emitEvent("collection.updated", c)
      return c
    }
    if (b.kind === "payout") {
      const p = this.payouts.get(b.id ?? "")
      if (!p || p.status !== "pending") return p
      Object.assign(p, { status: b.status ?? "succeeded", updatedAt: nowIso() })
      bus.emitEvent("payout.updated", p)
      return p
    }
    return undefined
  }

  listCollections(merchantId?: string) {
    return [...this.collections.values()].filter((c) => !merchantId || c.merchantId === merchantId).reverse()
  }
}
