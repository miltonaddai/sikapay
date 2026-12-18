// The only phone number used is the FAKE sandbox number (fakePhoneFor in data/markets.ts).
import type { ReactNode } from "react"
import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { fakePhoneFor, marketByCode } from "@/data/markets"
import { CRYPTO, XSTOCKS } from "@/data/assets"
import { SandboxProvider, useSandbox, type SignupInput } from "./store"

const wrapper = ({ children }: { children: ReactNode }) => <SandboxProvider>{children}</SandboxProvider>
const GH = marketByCode("GH")

const AMA: SignupInput = { businessName: "Demo Produce", category: "Market Trader", country: "GH", providerId: "mtn-gh", phone: fakePhoneFor("GH"), autoParkPct: 40 }

/** A signed-up merchant, with balances zeroed where a test wants exact arithmetic. */
function setup(input: Partial<SignupInput> = {}) {
  const hook = renderHook(() => useSandbox(), { wrapper })
  act(() => hook.result.current.signup({ ...AMA, ...input }))
  return hook
}
const s = (h: ReturnType<typeof setup>) => h.result.current

beforeEach(() => {
  localStorage.clear()
  // The store mirrors actions to the backend; keep tests offline.
  vi.stubGlobal("fetch", vi.fn(() => Promise.resolve(new Response("{}"))))
})

describe("signup", () => {
  it("throws outside the provider", () => {
    expect(() => renderHook(() => useSandbox())).toThrow(/inside SandboxProvider/)
  })

  it("seeds a merchant with balances and history, and mirrors to the API", () => {
    const h = setup()
    expect(s(h).merchant).toMatchObject({ businessName: "Demo Produce", country: "GH", autoParkPct: 40 })
    expect(s(h).state.localBalance).toBeGreaterThan(0)
    expect(s(h).state.crypto.USDC).toBeGreaterThan(0)
    expect(s(h).state.activity.length).toBeGreaterThan(0)
    expect(s(h).provider.id).toBe("mtn-gh")
    expect(fetch).toHaveBeenCalledWith("/api/sandbox/signup", expect.objectContaining({ method: "POST" }))
  })

  it("persists to localStorage and restores on reload", () => {
    const h = setup()
    const balance = s(h).state.localBalance
    h.unmount()
    const again = renderHook(() => useSandbox(), { wrapper })
    expect(again.result.current.merchant?.businessName).toBe("Demo Produce")
    expect(again.result.current.state.localBalance).toBe(balance)
  })

  it("signOut clears the merchant", () => {
    const h = setup()
    act(() => s(h).signOut())
    expect(s(h).merchant).toBeNull()
  })
})

describe("receivePayment (QR sale + auto-park)", () => {
  it("splits the sale between the local wallet and USDC", () => {
    const h = setup({ autoParkPct: 40 })
    const before = s(h).state
    act(() => void s(h).receivePayment(154, "Tomatoes"))
    const after = s(h).state
    const parked = Math.round((154 / GH.usdRate) * 0.4 * 100) / 100

    expect(after.localBalance).toBeCloseTo(before.localBalance + 154 * 0.6, 2)
    expect(after.crypto.USDC).toBeCloseTo(before.crypto.USDC + parked, 2)
    expect(after.cashflowScore).toBe(before.cashflowScore + 1)
    expect(after.activity.slice(0, 2).map((a) => a.type)).toEqual(["sweep", "qr"])
    expect(after.activity[1]).toMatchObject({ title: "Tomatoes", localAmount: 154, currency: "GHS" })
  })

  it("adds no sweep when auto-park is 0%, and labels blank sales", () => {
    const h = setup({ autoParkPct: 0 })
    const usdc = s(h).state.crypto.USDC
    act(() => void s(h).receivePayment(20, "  "))
    expect(s(h).state.activity[0]).toMatchObject({ type: "qr", title: "QR payment" })
    expect(s(h).state.crypto.USDC).toBe(usdc)
  })

  it("clamps the auto-park percentage", () => {
    const h = setup()
    act(() => s(h).setAutoPark(140))
    expect(s(h).merchant?.autoParkPct).toBe(100)
    act(() => s(h).setAutoPark(-5))
    expect(s(h).merchant?.autoParkPct).toBe(0)
  })
})

describe("swap", () => {
  it("converts local to USDC with a 0.5% fee", () => {
    const h = setup()
    const before = s(h).state
    let out: { received: number } | null = null
    act(() => void (out = s(h).swap("LOCAL", "USDC", 100)))
    expect(out!.received).toBeCloseTo((100 / GH.usdRate) * 0.995, 6)
    expect(s(h).state.localBalance).toBeCloseTo(before.localBalance - 100, 2)
    expect(s(h).state.crypto.USDC).toBeCloseTo(before.crypto.USDC + out!.received, 5)
  })

  it("prices crypto legs at the asset price", () => {
    const h = setup()
    const sol = CRYPTO.find((c) => c.id === "SOL")!
    let out: { received: number } | null = null
    act(() => void (out = s(h).swap("USDC", "SOL", 10)))
    expect(out!.received).toBeCloseTo((10 * 0.995) / sol.usdPrice, 6)
  })

  it("refuses same-side, zero and overdrawn swaps without changing state", () => {
    const h = setup()
    const before = s(h).state
    act(() => {
      expect(s(h).swap("USDC", "USDC", 1)).toBeNull()
      expect(s(h).swap("LOCAL", "USDC", 0)).toBeNull()
      expect(s(h).swap("LOCAL", "USDC", before.localBalance + 1)).toBeNull()
    })
    expect(s(h).state).toBe(before)
  })
})

describe("tradeStock", () => {
  const nvda = XSTOCKS.find((x) => x.symbol === "NVDAx")!

  it("buys fractional shares with USDC and tracks cost basis", () => {
    const h = setup()
    const before = s(h).state
    act(() => void expect(s(h).tradeStock("NVDAx", "buy", 10)).toBe(true))
    expect(s(h).state.stocks.NVDAx).toBeCloseTo((before.stocks.NVDAx ?? 0) + 10 / nvda.price, 6)
    expect(s(h).state.stockCost.NVDAx).toBeCloseTo((before.stockCost.NVDAx ?? 0) + 10, 2)
    expect(s(h).state.crypto.USDC).toBeCloseTo(before.crypto.USDC - 10, 2)
  })

  it("selling reduces cost basis proportionally", () => {
    const h = setup()
    const { stocks, stockCost } = s(h).state
    const half = (stocks.NVDAx / 2) * nvda.price
    act(() => void s(h).tradeStock("NVDAx", "sell", half))
    expect(s(h).state.stocks.NVDAx).toBeCloseTo(stocks.NVDAx / 2, 5)
    expect(s(h).state.stockCost.NVDAx).toBeCloseTo(stockCost.NVDAx / 2, 1)
  })

  it("refuses overspending, overselling and unknown symbols", () => {
    const h = setup()
    act(() => {
      expect(s(h).tradeStock("NVDAx", "buy", s(h).state.crypto.USDC + 1)).toBe(false)
      expect(s(h).tradeStock("AAPLx", "sell", 1)).toBe(false) // not held
      expect(s(h).tradeStock("XYZx", "buy", 1)).toBe(false)
    })
  })
})

describe("borrow / repay", () => {
  it("disburses to USDC, allows one loan at a time, and repays with interest", () => {
    const h = setup()
    const usdc = s(h).state.crypto.USDC
    act(() => void expect(s(h).borrow(50, 30, "usdc")).toBe(true))
    expect(s(h).state.loan).toMatchObject({ principalUsd: 50, termDays: 30 })
    expect(s(h).state.crypto.USDC).toBeCloseTo(usdc + 50, 2)
    act(() => void expect(s(h).borrow(10, 30, "usdc")).toBe(false))

    const owed = 50 * (1 + (18 / 100) * (30 / 365))
    act(() => void expect(s(h).repay(1000)).toBe(true)) // capped at what is owed
    expect(s(h).state.loan).toBeNull()
    expect(s(h).state.crypto.USDC).toBeCloseTo(usdc + 50 - owed, 2)
    expect(s(h).state.activity[0]).toMatchObject({ title: "Loan repaid in full", status: "repaid" })
  })

  it("disbursing to Mobile Money credits the local wallet", () => {
    const h = setup()
    const local = s(h).state.localBalance
    act(() => void s(h).borrow(20, 7, "momo"))
    expect(s(h).state.localBalance).toBeCloseTo(local + 20 * GH.usdRate, 2)
  })

  it("a partial repayment leaves the rest outstanding", () => {
    const h = setup()
    act(() => void s(h).borrow(50, 30, "usdc"))
    act(() => void s(h).repay(20))
    expect(s(h).state.loan).not.toBeNull()
    expect(s(h).state.activity[0].title).toBe("Loan repayment")
  })
})

describe("lend", () => {
  it("deposits and withdraws within limits", () => {
    const h = setup()
    const before = s(h).state.lending.accra ?? 0
    act(() => void expect(s(h).lend("accra", 15, "deposit")).toBe(true))
    expect(s(h).state.lending.accra).toBeCloseTo(before + 15, 2)
    act(() => {
      expect(s(h).lend("accra", before + 16, "withdraw")).toBe(false)
      expect(s(h).lend("nope", 1, "deposit")).toBe(false)
    })
    act(() => void expect(s(h).lend("accra", 15, "withdraw")).toBe(true))
    expect(s(h).state.lending.accra).toBeCloseTo(before, 2)
  })
})

describe("setCountry", () => {
  it("converts the local balance at reference rates and picks that market's first rail", () => {
    const h = setup()
    const ghs = s(h).state.localBalance
    act(() => s(h).setCountry("KE"))
    const ke = marketByCode("KE")
    expect(s(h).merchant).toMatchObject({ country: "KE", providerId: ke.providers[0].id })
    expect(s(h).state.localBalance).toBeCloseTo((ghs / GH.usdRate) * ke.usdRate, 1)
    expect(s(h).market.currency).toBe("KES")
  })
})

describe("totals", () => {
  it("net worth = local + crypto + stocks + lent - loan", () => {
    const h = setup()
    const t = s(h).totals
    expect(t.netUsd).toBeCloseTo(t.localUsd + t.cryptoUsd + t.stocksUsd + t.lentUsd, 6)
    act(() => void s(h).borrow(50, 30, "momo"))
    const t2 = s(h).totals
    expect(t2.netUsd).toBeCloseTo(t2.localUsd + t2.cryptoUsd + t2.stocksUsd + t2.lentUsd - 50, 6)
  })
})
