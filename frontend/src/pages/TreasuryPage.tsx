import { useMemo, useState } from "react"
import { ArrowDownUp, ChevronDown, TrendingUp } from "lucide-react"
import { InflationChart } from "@/components/InflationChart"
import { GUTTER, KpiStrip, PageHeader, Panel, RangeSlider, Toast, useAnimatedNumber } from "@/components/ui-bits"
import { useSandbox, type SwapSide } from "@/lib/store"
import { CRYPTO } from "@/data/assets"
import { formatLocal, formatUsd } from "@/data/markets"
import { cn } from "@/lib/utils"

const SIDES: SwapSide[] = ["LOCAL", "USDC", "USDT", "BTC", "SOL"]

function AssetSelect({ value, onChange, label, labelFor }: { value: SwapSide; onChange: (v: SwapSide) => void; label: string; labelFor: (s: SwapSide) => string }) {
  return (
    <label className="relative shrink-0">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as SwapSide)}
        className="press h-10 cursor-pointer appearance-none rounded-full border border-border bg-card pr-8 pl-3.5 text-sm font-semibold outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
      >
        {SIDES.map((s) => (
          <option key={s} value={s}>
            {labelFor(s)}
          </option>
        ))}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
    </label>
  )
}

export default function TreasuryPage() {
  const { merchant, market, state, totals, setAutoPark, swap } = useSandbox()
  const [from, setFrom] = useState<SwapSide>("LOCAL")
  const [to, setTo] = useState<SwapSide>("USDC")
  const [amt, setAmt] = useState("")
  const [toast, setToast] = useState<string | null>(null)
  const net = useAnimatedNumber(totals.netUsd)
  const parkPct = merchant?.autoParkPct ?? 0

  const label = (s: SwapSide) => (s === "LOCAL" ? market.currency : s)
  const bal = (s: SwapSide) => (s === "LOCAL" ? state.localBalance : state.crypto[s])
  const price = (s: SwapSide) => (s === "LOCAL" ? 1 / market.usdRate : CRYPTO.find((c) => c.id === s)!.usdPrice)
  const amount = Number(amt || 0)
  const receive = amount > 0 && from !== to ? (amount * price(from) * 0.995) / price(to) : 0
  const fmtSide = (s: SwapSide, v: number) =>
    s === "LOCAL" ? formatLocal(v, market) : `${v.toLocaleString("en-US", { maximumFractionDigits: CRYPTO.find((c) => c.id === s)!.decimals })} ${s}`
  const tooMuch = amount > bal(from) + 1e-9

  const holdings = useMemo(() => {
    const rows = [
      { id: "LOCAL", name: `${market.country} wallet`, color: "#0A4D3C", amount: state.localBalance, amountLabel: formatLocal(state.localBalance, market), price: 1 / market.usdRate, usd: totals.localUsd },
      ...CRYPTO.map((c) => ({
        id: c.id,
        name: c.name,
        color: c.color,
        amount: state.crypto[c.id],
        amountLabel: `${state.crypto[c.id].toLocaleString("en-US", { maximumFractionDigits: c.decimals })} ${c.id}`,
        price: c.usdPrice,
        usd: state.crypto[c.id] * c.usdPrice,
      })),
    ]
    const total = rows.reduce((s, r) => s + r.usd, 0) || 1
    return rows.map((r) => ({ ...r, share: r.usd / total }))
  }, [state.crypto, state.localBalance, totals.localUsd, market])

  const parked12 = 100 * ((1 - parkPct / 100) * (1 - market.depreciation) + parkPct / 100)
  const local12 = 100 * (1 - market.depreciation)

  const pickFrom = (s: SwapSide) => {
    if (s === to) setTo(from)
    setFrom(s)
  }
  const pickTo = (s: SwapSide) => {
    if (s === from) setFrom(to)
    setTo(s)
  }

  const doSwap = () => {
    const res = swap(from, to, amount)
    if (!res) return setToast("Not enough balance for this swap")
    setToast(`Swapped ${fmtSide(from, amount)} → ${fmtSide(to, res.received)}`)
    setAmt("")
  }

  return (
    <div className="animate-rise flex flex-1 flex-col">
      <PageHeader title="Treasury" description="Your local wallet, USDC vault and crypto in one place. Swap instantly and protect your takings from inflation." />
      <KpiStrip
        items={[
          { label: "Combined balance", value: formatUsd(net), sub: `≈ ${formatLocal(net * market.usdRate, market)}`, accent: true },
          { label: `${market.currency} wallet`, value: formatLocal(state.localBalance, market), sub: formatUsd(totals.localUsd) },
          { label: "USDC parked", value: <span className="text-success">{formatUsd(state.crypto.USDC)}</span>, sub: `${parkPct}% auto-park` },
          { label: "Other crypto", value: formatUsd(totals.cryptoUsd - state.crypto.USDC), sub: "USDT · BTC · SOL" },
          { label: "xStocks + lent", value: formatUsd(totals.stocksUsd + totals.lentUsd), sub: "On-chain" },
        ]}
      />

      <div className="grid flex-1 gap-px bg-border xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
        {/* Swap */}
        <Panel title="Instant swap" description={`${market.currency} ⇄ USDC, USDT, BTC or SOL`}>
          <div className="mx-auto max-w-xl">
            <div className="rounded-2xl bg-muted p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>You pay</span>
                <button onClick={() => setAmt(String(bal(from)))} className="truncate font-medium tabular hover:text-foreground">
                  Balance: {fmtSide(from, bal(from))} · <span className="text-gold">Max</span>
                </button>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <input
                  value={amt}
                  onChange={(e) => setAmt(e.target.value.replace(/[^0-9.]/g, ""))}
                  inputMode="decimal"
                  placeholder="0.00"
                  aria-label="Amount to swap"
                  className={cn("w-0 min-w-0 flex-1 bg-transparent text-3xl font-semibold tabular outline-none placeholder:text-muted-foreground/50", tooMuch && "text-terracotta")}
                />
                <AssetSelect value={from} onChange={pickFrom} label="Pay with" labelFor={label} />
              </div>
            </div>

            <div className="relative z-10 -my-3.5 flex justify-center">
              <button
                onClick={() => {
                  setFrom(to)
                  setTo(from)
                }}
                className="press grid size-10 place-items-center rounded-full border-4 border-card bg-gold-bright text-[#0A4D3C]"
                aria-label="Flip swap direction"
              >
                <ArrowDownUp className="size-4" />
              </button>
            </div>

            <div className="rounded-2xl bg-muted p-4">
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <span>You receive</span>
                <span className="truncate tabular">Balance: {fmtSide(to, bal(to))}</span>
              </div>
              <div className="mt-2 flex items-center gap-3">
                <div className="min-w-0 flex-1 truncate text-3xl font-semibold text-success tabular">
                  {receive > 0 ? receive.toLocaleString("en-US", { maximumFractionDigits: to === "BTC" ? 8 : to === "SOL" ? 4 : 2 }) : "0.00"}
                </div>
                <AssetSelect value={to} onChange={pickTo} label="Receive" labelFor={label} />
              </div>
            </div>

            <dl className="mt-4 space-y-2 text-sm">
              {[
                ["Rate", `1 ${label(from)} = ${(price(from) / price(to)).toLocaleString("en-US", { maximumFractionDigits: 6 })} ${label(to)}`],
                ["Swap fee", "0.5%"],
                ["Settlement", "~2s on-chain"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="truncate text-right font-medium tabular">{v}</dd>
                </div>
              ))}
            </dl>

            <button
              onClick={doSwap}
              disabled={amount <= 0 || from === to || tooMuch}
              className="press mt-5 h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground disabled:opacity-40"
            >
              {tooMuch ? `Not enough ${label(from)}` : `Swap ${label(from)} to ${label(to)}`}
            </button>
          </div>
        </Panel>

        {/* Auto-park + chart */}
        <Panel
          title="Auto-park to USDC"
          description={`This share of every QR sale sweeps into USDC at 1 USD = ${market.usdRate} ${market.currency}.`}
          action={<span className="rounded-lg bg-gold-soft px-3 py-1 text-lg font-bold text-gold tabular">{parkPct}%</span>}
        >
          <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] 2xl:gap-10">
            <div className="min-w-0">
              <RangeSlider value={parkPct} min={0} max={100} onChange={setAutoPark} ariaLabel="Auto-park percentage" />
              <div className="mt-3 grid grid-cols-5 gap-1.5">
                {[0, 25, 50, 75, 100].map((p) => (
                  <button
                    key={p}
                    onClick={() => setAutoPark(p)}
                    className={cn("press rounded-lg py-1.5 text-xs font-semibold tabular", parkPct === p ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
                  >
                    {p}%
                  </button>
                ))}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-3">
                <div className="min-w-0 rounded-xl bg-muted p-3.5">
                  <div className="truncate text-xs text-muted-foreground">Per {formatLocal(market.presets[3], market)} sale</div>
                  <div className="mt-0.5 text-lg font-semibold text-success tabular">+{formatUsd((market.presets[3] / market.usdRate) * (parkPct / 100))}</div>
                  <div className="text-xs text-muted-foreground">to USDC vault</div>
                </div>
                <div className="min-w-0 rounded-xl bg-mint-soft p-3.5">
                  <div className="text-xs text-success">12-month shield</div>
                  <div className="mt-0.5 flex items-center gap-1 text-lg font-semibold text-success tabular">
                    <TrendingUp className="size-4" /> +{(parked12 - local12).toFixed(1)} pts
                  </div>
                  <div className="truncate text-xs text-muted-foreground">vs holding only {market.currency}</div>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                Purchasing power indexed to 100 today, assuming ~{(market.depreciation * 100).toFixed(0)}% yearly {market.currency} depreciation vs USD (sandbox estimate).
              </p>
            </div>
            <div className="min-w-0">
              <div className="mb-2 text-sm font-medium">Purchasing power over 12 months</div>
              <InflationChart depreciation={market.depreciation} parkPct={parkPct} currency={market.currency} />
            </div>
          </div>
        </Panel>

        {/* Holdings table */}
        <section className="min-w-0 bg-card xl:col-span-2">
          <div className={cn("border-b border-border py-4", GUTTER)}>
            <h2 className="text-base font-semibold">Holdings</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Everything in your wallet and vault, valued in USD and {market.currency}.</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr className="[&>th]:py-2.5 [&>th]:font-medium">
                  <th className={cn("text-left", GUTTER)}>Asset</th>
                  <th className="px-4 text-right">Balance</th>
                  <th className="hidden px-4 text-right md:table-cell">Price</th>
                  <th className="px-4 text-right">Value (USD)</th>
                  <th className="hidden px-4 text-right lg:table-cell">Value ({market.currency})</th>
                  <th className={cn("hidden w-[22%] text-left md:table-cell", GUTTER)}>Allocation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {holdings.map((h) => (
                  <tr key={h.id} className="hover:bg-muted/40">
                    <td className={cn("py-3", GUTTER)}>
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full text-[10px] font-bold text-white" style={{ background: h.color }}>
                          {h.id === "LOCAL" ? market.currency : h.id}
                        </span>
                        <span className="truncate font-semibold">{h.name}</span>
                      </div>
                    </td>
                    <td className="px-4 text-right whitespace-nowrap tabular">{h.amountLabel}</td>
                    <td className="hidden px-4 text-right whitespace-nowrap text-muted-foreground tabular md:table-cell">{h.id === "LOCAL" ? `$${h.price.toFixed(4)}` : formatUsd(h.price)}</td>
                    <td className="px-4 text-right font-semibold whitespace-nowrap tabular">{formatUsd(h.usd)}</td>
                    <td className="hidden px-4 text-right whitespace-nowrap text-muted-foreground tabular lg:table-cell">{formatLocal(h.usd * market.usdRate, market)}</td>
                    <td className={cn("hidden md:table-cell", GUTTER)}>
                      <div className="flex items-center gap-3">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full" style={{ width: `${Math.max(1, h.share * 100)}%`, background: h.color }} />
                        </div>
                        <span className="w-10 text-right text-xs text-muted-foreground tabular">{(h.share * 100).toFixed(0)}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
