import { describe, expect, it } from "vitest"
import { fakePhoneFor, formatLocal, formatUsd, fromUsd, MARKETS, marketByCode, providerById, toUsd } from "./markets"

describe("markets data", () => {
  it("has unique country codes and globally unique provider ids", () => {
    expect(new Set(MARKETS.map((m) => m.code)).size).toBe(MARKETS.length)
    const ids = MARKETS.flatMap((m) => m.providers.map((p) => p.id))
    expect(new Set(ids).size).toBe(ids.length)
  })

  it("every market is usable: positive rate, a provider, quick amounts", () => {
    for (const m of MARKETS) {
      expect(m.usdRate, m.code).toBeGreaterThan(0)
      expect(m.providers.length, m.code).toBeGreaterThan(0)
      expect(m.presets.length, m.code).toBeGreaterThan(0)
      expect([0, 2], m.code).toContain(m.decimals)
    }
  })
})

describe("market helpers", () => {
  const gh = marketByCode("GH")
  const sn = marketByCode("SN")

  it("converts between local currency and USD", () => {
    expect(toUsd(gh.usdRate * 10, gh)).toBeCloseTo(10)
    expect(fromUsd(2, gh)).toBeCloseTo(gh.usdRate * 2)
  })

  it("formats with the market's symbol and decimals", () => {
    expect(formatLocal(1234.5, gh)).toBe("₵1,234.50")
    expect(formatLocal(1500, sn)).toBe("1,500 CFA")
    expect(formatLocal(2_500_000, marketByCode("NG"), { compact: true })).toBe("₦2.50M")
    expect(formatUsd(3.1)).toBe("$3.10")
  })

  it("falls back to the first provider for an unknown id", () => {
    expect(providerById(gh, "mtn-gh").name).toBe("MTN MoMo")
    expect(providerById(gh, "nope")).toBe(gh.providers[0])
  })
})

describe("FAKE sandbox phone numbers", () => {
  it("are each country's area code + the FAKE suffix", () => {
    expect(fakePhoneFor("GH")).toBe("0244 000000")
    for (const m of MARKETS) expect(m.phonePlaceholder).toBe(`${m.areaCode} 000000`)
  })
})
