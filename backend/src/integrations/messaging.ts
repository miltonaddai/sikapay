/**
 * Layer 1b: USSD menu + SMS receipts for feature phones and no-data merchants.
 * Live targets: Africa's Talking or Hubtel. Both POST USSD sessions in roughly the shape below
 * (sessionId, phoneNumber, serviceCode, text = inputs joined by "*") and expect
 * "CON …" (continue) or "END …" (close) back as plain text.
 */
import { nowIso, uid } from "./core.js"

export interface SmsMessage {
  id: string
  to: string
  text: string
  status: "sent"
  at: string
}

export interface SmsSender {
  readonly name: string
  send(to: string, text: string): Promise<SmsMessage>
}

export interface UssdRequest {
  sessionId: string
  phoneNumber: string
  serviceCode: string
  text: string
}

/** Sandbox SMS: writes to an outbox you can read at GET /api/integrations/sms/outbox. */
export class SandboxSms implements SmsSender {
  readonly name = "sandbox"
  readonly outbox: SmsMessage[] = []
  async send(to: string, text: string) {
    const m: SmsMessage = { id: uid("sms"), to, text: text.slice(0, 160), status: "sent", at: nowIso() }
    this.outbox.unshift(m)
    return m
  }
}

/** What the USSD menu needs from the rest of the app, kept narrow so the menu is easy to test. */
export interface UssdContext {
  merchantFor(phone: string): { id: string; name: string; railId: string; currency: string; autoParkPct: number } | undefined
  balanceText(merchantId: string): Promise<string>
  requestPayment(merchantId: string, payerPhone: string, amountMajor: number): Promise<string>
  setAutoPark(merchantId: string, pct: number): void
  recentSalesText(merchantId: string): string
}

/**
 * Stateless menu: the provider resends the whole input path each step, so we route on it.
 * Path "" -> main menu, "2*0241234567*50" -> request ₵50 from that payer (a FAKE example MoMo number), etc.
 */
export async function handleUssd(req: UssdRequest, ctx: UssdContext): Promise<string> {
  const m = ctx.merchantFor(req.phoneNumber)
  if (!m) return "END This number has no SikaPay merchant account. Sign up in the app first."
  const parts = req.text ? req.text.split("*") : []
  const [choice, a, b] = parts

  if (!choice) return `CON SikaPay · ${m.name}\n1. Balance\n2. Request payment\n3. Auto-park (${m.autoParkPct}%)\n4. Recent sales`
  switch (choice) {
    case "1":
      return `END ${await ctx.balanceText(m.id)}`
    case "2":
      if (!a) return "CON Customer phone number:"
      if (!b) return `CON Amount in ${m.currency}:`
      if (!(Number(b) > 0)) return "END Invalid amount."
      return `END ${await ctx.requestPayment(m.id, a, Number(b))}`
    case "3": {
      if (!a) return "CON Auto-park % into USDC:\n1. 0%\n2. 25%\n3. 50%\n4. 75%"
      const pct = { "1": 0, "2": 25, "3": 50, "4": 75 }[a]
      if (pct === undefined) return "END Invalid choice."
      ctx.setAutoPark(m.id, pct)
      return `END Auto-park set to ${pct}%.`
    }
    case "4":
      return `END ${ctx.recentSalesText(m.id)}`
    default:
      return "END Invalid choice."
  }
}
