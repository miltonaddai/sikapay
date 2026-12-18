import { useState } from "react"
import { ShieldCheck, Smartphone, Users, Vault } from "lucide-react"
import { Flag } from "@/components/brand"
import { GUTTER, KpiStrip, PageHeader, Panel, Pill, RangeSlider, Segmented, Toast } from "@/components/ui-bits"
import { useSandbox } from "@/lib/store"
import { POOLS } from "@/data/assets"
import { formatLocal, formatUsd } from "@/data/markets"
import { cn } from "@/lib/utils"

function ArcGauge({ value, label, sub, color }: { value: number; label: string; sub: string; color: string }) {
  const r = 80
  const cx = 110
  const cy = 105
  const start = 150
  const sweep = 240
  const pt = (deg: number) => [cx + r * Math.cos((deg * Math.PI) / 180), cy + r * Math.sin((deg * Math.PI) / 180)]
  const arc = (from: number, to: number) => {
    const [x1, y1] = pt(from)
    const [x2, y2] = pt(to)
    const large = to - from > 180 ? 1 : 0
    return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`
  }
  const v = Math.max(0, Math.min(1, value))
  return (
    <svg viewBox="0 0 220 180" className="mx-auto w-full max-w-[260px]" role="img" aria-label={`Health factor ${label}, ${sub}`}>
      <path d={arc(start, start + sweep)} stroke="var(--muted)" strokeWidth="14" fill="none" strokeLinecap="round" />
      {v > 0.005 && <path d={arc(start, start + sweep * v)} stroke={color} strokeWidth="14" fill="none" strokeLinecap="round" style={{ transition: "all 700ms cubic-bezier(.2,.8,.2,1)" }} />}
      <text x={cx} y={cy + 4} textAnchor="middle" fontSize="34" fontWeight="700" fill="var(--foreground)">
        {label}
      </text>
      <text x={cx} y={cy + 28} textAnchor="middle" fontSize="13" fontWeight="500" fill="var(--muted-foreground)">
        {sub}
      </text>
    </svg>
  )
}

export default function LendingPage() {
  const { merchant, market, provider, state, totals, borrow, repay, lend } = useSandbox()
  const [tab, setTab] = useState<"borrow" | "lend">("borrow")
  const collateral = state.crypto.USDC + totals.stocksUsd
  const scoreBoost = (state.cashflowScore - 600) / 250
  const maxBorrow = Math.max(20, Math.round(collateral * (0.35 + 0.4 * Math.max(0, Math.min(1, scoreBoost)))))
  const [amountRaw, setAmount] = useState(Math.round(maxBorrow * 0.4))
  const amount = Math.max(5, Math.min(amountRaw, maxBorrow))
  const [term, setTerm] = useState(30)
  const [to, setTo] = useState<"momo" | "usdc">("momo")
  const [repayAmt, setRepayAmt] = useState("")
  const [toast, setToast] = useState<string | null>(null)
  const [poolAmt, setPoolAmt] = useState<Record<string, string>>({})

  const loan = state.loan
  const interest = amount * 0.18 * (term / 365)
  const ltv = collateral > 0 ? amount / (collateral + amount * 0.5) : 1
  const health = Math.max(0, 1 - ltv)
  const healthColor = health > 0.6 ? "var(--success)" : health > 0.35 ? "var(--gold-bright)" : "var(--terracotta)"
  const owed = loan ? loan.outstandingUsd * (1 + (loan.apr / 100) * (loan.termDays / 365)) : 0

  const onBorrow = () => {
    if (borrow(amount, term, to)) setToast(`Loan of ${formatUsd(amount)} disbursed to ${to === "momo" ? provider.name : "USDC vault"}`)
    else setToast("You already have an active loan")
  }
  const onRepay = (v: number) => {
    if (repay(v)) {
      setToast(`Repaid ${formatUsd(Math.min(v, owed))} from USDC`)
      setRepayAmt("")
    } else setToast("Not enough USDC to repay")
  }

  return (
    <div className="animate-rise flex flex-1 flex-col">
      <PageHeader
        title="Borrow & lend"
        description="Working capital backed by your QR sales and collateral, paid straight to Mobile Money. Or supply USDC to merchant pools and earn yield."
        action={
          <Segmented
            value={tab}
            onChange={setTab}
            className="w-full sm:w-auto"
            options={[
              { value: "borrow", label: "Borrow" },
              { value: "lend", label: "Lend" },
            ]}
          />
        }
      />
      <KpiStrip
        items={[
          { label: "QR cashflow score", value: state.cashflowScore, sub: `From ${state.activity.filter((a) => a.type === "qr").length} verified payments`, accent: true },
          { label: "Collateral", value: formatUsd(collateral), sub: "USDC + xStocks" },
          { label: "Borrow limit", value: formatUsd(maxBorrow, 0), sub: loan ? "Loan active" : "Available now" },
          { label: "Supplied to pools", value: formatUsd(totals.lentUsd), sub: "Earning yield" },
        ]}
      />

      {tab === "borrow" ? (
        <div className="grid flex-1 gap-px bg-border lg:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_460px]">
          {loan ? (
            <Panel title="Active loan" action={<Pill tone="gold">Active</Pill>}>
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border">
                {[
                  { k: "Principal", v: formatUsd(loan.principalUsd) },
                  { k: "Total owed", v: formatUsd(owed) },
                  { k: "Term", v: `${loan.termDays} days` },
                ].map((c) => (
                  <div key={c.k} className="min-w-0 bg-card p-4">
                    <div className="text-xs text-muted-foreground">{c.k}</div>
                    <div className="mt-0.5 truncate text-lg font-semibold tabular sm:text-xl">{c.v}</div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Disbursed {new Date(loan.at).toLocaleString()} to {loan.disbursedTo === "momo" ? `${provider.name} · ${merchant?.phone}` : "USDC vault"} · APR {loan.apr}%
              </p>
              <div className="mt-6 flex max-w-2xl flex-col gap-2 sm:flex-row">
                <label className="relative flex-1">
                  <span className="sr-only">Repayment amount</span>
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-semibold text-gold">$</span>
                  <input value={repayAmt} onChange={(e) => setRepayAmt(e.target.value.replace(/[^0-9.]/g, ""))} placeholder={owed.toFixed(2)} inputMode="decimal" className="field h-12 pl-8 tabular" />
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={() => onRepay(Number(repayAmt || 0))} disabled={Number(repayAmt || 0) <= 0} className="press h-12 rounded-xl border border-border px-4 text-sm font-semibold hover:bg-muted disabled:opacity-40">
                    Repay
                  </button>
                  <button onClick={() => onRepay(owed)} className="press h-12 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground">
                    Repay all
                  </button>
                </div>
              </div>
              <div className="mt-2 text-xs text-muted-foreground">
                USDC available: <span className="font-medium text-foreground tabular">{formatUsd(state.crypto.USDC)}</span>
              </div>
            </Panel>
          ) : (
            <Panel title="Micro-loan" description="Choose an amount, term and where to receive it." action={<Pill tone="mint">Up to {formatUsd(maxBorrow, 0)}</Pill>}>
              <div className="grid gap-8 xl:grid-cols-2 xl:gap-10">
                <div className="min-w-0">
                  <div className="rounded-2xl bg-muted p-6 text-center">
                    <div className="text-xs text-muted-foreground">Borrow</div>
                    <div className="mt-1 text-5xl font-bold tabular 2xl:text-6xl">{formatUsd(amount, 0)}</div>
                    <div className="mt-1 text-xs text-muted-foreground tabular">≈ {formatLocal(amount * market.usdRate, market)}</div>
                  </div>
                  <div className="mt-5">
                    <RangeSlider value={amount} min={5} max={maxBorrow} step={1} onChange={setAmount} ariaLabel="Loan amount" />
                    <div className="mt-1.5 flex justify-between text-xs text-muted-foreground tabular">
                      <span>$5</span>
                      <span>{formatUsd(maxBorrow, 0)}</span>
                    </div>
                  </div>
                  <div className="mt-5 mb-2 flex items-center justify-between text-sm">
                    <span className="font-medium">Term</span>
                    <span className="text-muted-foreground tabular">{term} days</span>
                  </div>
                  <div className="grid grid-cols-4 gap-2">
                    {[7, 14, 30, 90].map((t) => (
                      <button
                        key={t}
                        onClick={() => setTerm(t)}
                        className={cn("press rounded-lg py-2 text-sm font-semibold tabular", term === t ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
                      >
                        {t}d
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex min-w-0 flex-col">
                  <div className="mb-2 text-sm font-medium">Disburse to</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {(
                      [
                        { id: "momo", icon: Smartphone, t: provider.name, s: merchant?.phone ?? "" },
                        { id: "usdc", icon: Vault, t: "USDC vault", s: "On-chain" },
                      ] as const
                    ).map(({ id, icon: Icon, t, s }) => (
                      <button
                        key={id}
                        onClick={() => setTo(id)}
                        aria-pressed={to === id}
                        className={cn("press flex min-w-0 items-center gap-3 rounded-xl border p-3.5 text-left", to === id ? "border-gold bg-gold-soft" : "border-border hover:bg-muted")}
                      >
                        <Icon className="size-5 shrink-0 text-gold" />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">{t}</div>
                          <div className="truncate text-xs text-muted-foreground">{s}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                  <dl className="mt-5 space-y-2.5 rounded-xl border border-dashed border-border p-4 text-sm">
                    {[
                      ["Interest (18% APR)", formatUsd(interest)],
                      [`Repay by day ${term}`, formatUsd(amount + interest)],
                      ["Disbursed in", "~5 seconds"],
                      ["Underwriting", "QR cashflow + collateral"],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">{k}</dt>
                        <dd className="text-right font-medium tabular">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <button onClick={onBorrow} className="press mt-5 h-12 w-full rounded-xl bg-primary text-sm font-semibold text-primary-foreground xl:mt-auto">
                    Borrow {formatUsd(amount, 0)} instantly
                  </button>
                </div>
              </div>
            </Panel>
          )}

          <Panel title="Health factor" description={loan ? "Your active loan vs. collateral" : "Preview for the selected amount"}>
            <ArcGauge
              value={loan ? Math.max(0, 1 - owed / Math.max(1, collateral + owed)) : health}
              label={(loan ? 1 + collateral / Math.max(0.01, owed) : 1 + health * 2).toFixed(2)}
              sub={loan ? "Active loan" : `LTV ${(ltv * 100).toFixed(0)}%`}
              color={healthColor}
            />
            <div className="mt-1 grid grid-cols-3 gap-2 text-center text-xs font-medium">
              <div className="rounded-lg bg-terracotta-soft py-1.5 text-terracotta">Risky</div>
              <div className="rounded-lg bg-gold-soft py-1.5 text-gold">Fair</div>
              <div className="rounded-lg bg-mint-soft py-1.5 text-success">Healthy</div>
            </div>
            <div className="mt-6 divide-y divide-border border-t border-border">
              <div className="flex items-center gap-3 py-3.5">
                <div className="grid size-10 shrink-0 place-items-center rounded-full bg-gold-soft text-xs font-bold text-gold tabular">{state.cashflowScore}</div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold">QR cashflow score</div>
                  <div className="text-xs text-muted-foreground">Rises with every verified sale</div>
                </div>
              </div>
              <div className="flex items-center gap-3 py-3.5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mint-soft">
                  <ShieldCheck className="size-5 text-success" />
                </span>
                <div className="min-w-0">
                  <div className="text-sm font-semibold">Collateral</div>
                  <div className="truncate text-xs text-muted-foreground tabular">
                    {formatUsd(state.crypto.USDC)} USDC + {formatUsd(totals.stocksUsd)} xStocks
                  </div>
                </div>
              </div>
            </div>
          </Panel>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className={cn("flex flex-wrap items-center justify-between gap-3 border-b border-border bg-card py-4", GUTTER)}>
            <div>
              <h2 className="text-base font-semibold">Merchant liquidity pools</h2>
              <p className="text-sm text-muted-foreground">Supply USDC to African trader pools and earn yield.</p>
            </div>
            <Pill tone="mint">Available {formatUsd(state.crypto.USDC)}</Pill>
          </div>
          <div className="grid flex-1 gap-px bg-border md:grid-cols-2 xl:grid-cols-3">
            {POOLS.map((p) => {
              const supplied = state.lending[p.id] ?? 0
              const v = Number(poolAmt[p.id] || 0)
              return (
                <article key={p.id} className={cn("flex min-w-0 flex-col bg-card py-6", GUTTER)}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <Flag code={p.country} className="text-2xl" />
                      <h3 className="mt-3 text-lg font-semibold">{p.name}</h3>
                      <div className="truncate text-sm text-muted-foreground">{p.city}</div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-3xl font-bold text-success tabular">{p.apy}%</div>
                      <div className="text-xs font-medium text-muted-foreground">APY</div>
                    </div>
                  </div>
                  <dl className="mt-6 grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border text-xs">
                    {[
                      ["TVL", `$${(p.tvlUsd / 1e6).toFixed(2)}M`],
                      ["Utilization", `${p.utilization}%`],
                      ["Traders", p.merchants.toLocaleString()],
                    ].map(([k, val]) => (
                      <div key={k} className="bg-card p-3">
                        <dt className="flex items-center gap-1 text-muted-foreground">
                          {k === "Traders" && <Users className="size-3" />}
                          {k}
                        </dt>
                        <dd className="mt-0.5 text-sm font-semibold tabular">{val}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-forest dark:bg-mint" style={{ width: `${p.utilization}%` }} />
                  </div>
                  <div className="mt-5 flex items-center justify-between gap-2 text-sm">
                    <span className="text-muted-foreground">Your supply</span>
                    <span className="text-right font-semibold tabular">
                      {formatUsd(supplied)} <span className="text-xs font-medium text-success">+{formatUsd((supplied * p.apy) / 100 / 12)}/mo</span>
                    </span>
                  </div>
                  <div className="mt-auto pt-4">
                    <label className="relative block">
                      <span className="sr-only">Amount for {p.name}</span>
                      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 font-semibold text-gold">$</span>
                      <input
                        value={poolAmt[p.id] ?? ""}
                        onChange={(e) => setPoolAmt((s) => ({ ...s, [p.id]: e.target.value.replace(/[^0-9.]/g, "") }))}
                        placeholder="0.00"
                        inputMode="decimal"
                        className="field pl-8 tabular"
                      />
                    </label>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button
                        onClick={() => {
                          if (lend(p.id, v, "deposit")) {
                            setToast(`Supplied ${formatUsd(v)} to ${p.name}`)
                            setPoolAmt((s) => ({ ...s, [p.id]: "" }))
                          } else setToast("Enter an amount within your USDC balance")
                        }}
                        className="press h-10 rounded-lg bg-primary text-sm font-semibold text-primary-foreground"
                      >
                        Deposit
                      </button>
                      <button
                        onClick={() => {
                          const amt = v > 0 ? v : supplied
                          if (lend(p.id, amt, "withdraw")) {
                            setToast(`Withdrew ${formatUsd(amt)} from ${p.name}`)
                            setPoolAmt((s) => ({ ...s, [p.id]: "" }))
                          } else setToast("Nothing to withdraw from this pool")
                        }}
                        disabled={supplied <= 0}
                        className="press h-10 rounded-lg border border-border text-sm font-semibold hover:bg-muted disabled:opacity-40"
                      >
                        Withdraw
                      </button>
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
