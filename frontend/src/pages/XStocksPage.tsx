import { useState } from "react"
import { ArrowDownRight, ArrowUpRight } from "lucide-react"
import { GUTTER, KpiStrip, PageHeader, Segmented, Sparkline, Toast, useMediaQuery } from "@/components/ui-bits"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useSandbox } from "@/lib/store"
import { XSTOCKS, type XStock } from "@/data/assets"
import { formatLocal, formatUsd } from "@/data/markets"
import { cn } from "@/lib/utils"

function Ticker({ x, size = "md" }: { x: XStock; size?: "sm" | "md" | "lg" }) {
  return (
    <div
      className={cn(
        "grid shrink-0 place-items-center rounded-xl font-bold text-white",
        size === "lg" ? "size-12 text-xs" : size === "md" ? "size-10 text-[10px]" : "size-8 text-[9px]",
      )}
      style={{ background: x.color === "#14201A" ? "#2A3A33" : x.color }}
    >
      {x.symbol.replace(/x$/, "")}
    </div>
  )
}

function Change({ v }: { v: number }) {
  const up = v >= 0
  return (
    <span className={cn("inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-xs font-semibold tabular", up ? "bg-mint-soft text-success" : "bg-terracotta-soft text-terracotta")}>
      {up ? <ArrowUpRight className="size-3.5" /> : <ArrowDownRight className="size-3.5" />}
      {Math.abs(v).toFixed(2)}%
    </span>
  )
}

export default function XStocksPage() {
  const { market, state, totals, tradeStock } = useSandbox()
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  const [symbol, setSymbol] = useState(XSTOCKS[0].symbol)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [side, setSide] = useState<"buy" | "sell">("buy")
  const [usd, setUsd] = useState("10")
  const [toast, setToast] = useState<string | null>(null)

  const selected = XSTOCKS.find((x) => x.symbol === symbol)!
  const held = XSTOCKS.filter((x) => (state.stocks[x.symbol] ?? 0) > 0)
  const cost = held.reduce((s, x) => s + (state.stockCost[x.symbol] ?? 0), 0)
  const pnl = totals.stocksUsd - cost

  const select = (x: XStock, s: "buy" | "sell" = "buy") => {
    setSymbol(x.symbol)
    setSide(s)
    setUsd(s === "buy" ? "10" : ((state.stocks[x.symbol] ?? 0) * x.price).toFixed(2))
    if (!isDesktop) setDialogOpen(true)
  }

  const amount = Number(usd || 0)
  const shares = amount / selected.price
  const heldSel = state.stocks[selected.symbol] ?? 0
  const maxSell = heldSel * selected.price
  const invalid = amount < (side === "buy" ? 1 : 0.01) || (side === "buy" ? amount > state.crypto.USDC : amount > maxSell + 0.005)

  const confirm = () => {
    if (invalid) return
    if (tradeStock(selected.symbol, side, amount)) {
      setToast(`${side === "buy" ? "Bought" : "Sold"} ${shares.toFixed(4)} ${selected.symbol} for ${formatUsd(amount)}`)
      setDialogOpen(false)
      setUsd(side === "buy" ? "10" : "0")
    }
  }

  const ticket = (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Ticker x={selected} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-lg font-semibold">{selected.symbol}</span>
            <Change v={selected.change24h} />
          </div>
          <div className="truncate text-sm text-muted-foreground">
            {selected.name} · {selected.sector}
          </div>
        </div>
      </div>
      <div>
        <div className="text-3xl font-bold tabular">{formatUsd(selected.price)}</div>
        <div className="text-xs text-muted-foreground tabular">≈ {formatLocal(selected.price * market.usdRate, market)} per share</div>
      </div>
      <Sparkline data={selected.spark} color={selected.change24h >= 0 ? "var(--success)" : "var(--terracotta)"} className="h-24" />

      <Segmented
        className="w-full"
        value={side}
        onChange={(s) => {
          setSide(s)
          setUsd(s === "buy" ? "10" : maxSell.toFixed(2))
        }}
        options={[
          { value: "buy", label: "Buy" },
          { value: "sell", label: "Sell" },
        ]}
      />
      <div className="rounded-2xl bg-muted p-4 text-center">
        <div className="text-xs text-muted-foreground">{side === "buy" ? "Spend" : "Sell value"} (USDC)</div>
        <div className="mt-1 flex items-center justify-center text-4xl font-bold tabular">
          <span className="text-gold">$</span>
          <input value={usd} onChange={(e) => setUsd(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" aria-label="Amount in USDC" className="w-36 bg-transparent text-center outline-none" />
        </div>
        <div className="mt-1 text-xs text-muted-foreground tabular">
          ≈ {shares.toFixed(6)} {selected.symbol}
        </div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {(side === "buy" ? [1, 5, 10, 25, 50] : [0.25, 0.5, 1]).map((v) => (
          <button
            key={v}
            onClick={() => setUsd(side === "buy" ? String(v) : (maxSell * v).toFixed(2))}
            className="press rounded-lg border border-border px-3 py-1.5 text-xs font-semibold tabular hover:bg-muted"
          >
            {side === "buy" ? `$${v}` : v === 1 ? "Max" : `${v * 100}%`}
          </button>
        ))}
      </div>
      <dl className="space-y-1.5 text-sm">
        {[
          ["USDC available", formatUsd(state.crypto.USDC)],
          ["Holding", `${heldSel.toFixed(4)} ${selected.symbol}`],
          ["Minimum", "$1.00"],
        ].map(([k, v]) => (
          <div key={k} className="flex justify-between">
            <dt className="text-muted-foreground">{k}</dt>
            <dd className="font-medium tabular">{v}</dd>
          </div>
        ))}
      </dl>
      <button
        onClick={confirm}
        disabled={invalid}
        className={cn("press h-12 w-full rounded-xl text-sm font-semibold disabled:opacity-40", side === "buy" ? "bg-primary text-primary-foreground" : "bg-terracotta text-white")}
      >
        {invalid && side === "buy" && amount > state.crypto.USDC
          ? "Not enough USDC"
          : invalid && side === "buy"
            ? "Minimum $1"
            : invalid
              ? "Not enough shares"
              : `Confirm ${side} · ${formatUsd(amount)}`}
      </button>
    </div>
  )

  const positions = (
    <div>
      <div className="mb-2 text-sm font-semibold">Your positions</div>
      {held.length === 0 ? (
        <p className="text-sm text-muted-foreground">No positions yet.</p>
      ) : (
        <ul className="divide-y divide-border rounded-xl border border-border">
          {held.map((x) => {
            const sh = state.stocks[x.symbol] ?? 0
            const val = sh * x.price
            const p = val - (state.stockCost[x.symbol] ?? 0)
            return (
              <li key={x.symbol}>
                <button onClick={() => select(x, "sell")} className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-muted/50">
                  <Ticker x={x} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{x.symbol}</div>
                    <div className="text-xs text-muted-foreground tabular">{sh.toFixed(4)} sh</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold tabular">{formatUsd(val)}</div>
                    <div className={cn("text-xs tabular", p >= 0 ? "text-success" : "text-terracotta")}>
                      {p >= 0 ? "+" : "−"}
                      {formatUsd(Math.abs(p))}
                    </div>
                  </div>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )

  return (
    <div className="animate-rise flex flex-1 flex-col">
      <PageHeader title="xStocks" description="Invest parked USDC in tokenized global stocks. Fractional shares from $1, settled on-chain, with no foreign brokerage account." />
      <KpiStrip
        items={[
          { label: "Portfolio value", value: formatUsd(totals.stocksUsd), sub: `${held.length} position${held.length === 1 ? "" : "s"}`, accent: true },
          { label: "Unrealized P&L", value: <span className={pnl >= 0 ? "text-success" : "text-terracotta"}>{(pnl >= 0 ? "+" : "−") + formatUsd(Math.abs(pnl))}</span>, sub: cost > 0 ? `${((pnl / cost) * 100).toFixed(2)}% all time` : "—" },
          { label: "USDC available", value: formatUsd(state.crypto.USDC), sub: "Buying power" },
          { label: "Cost basis", value: formatUsd(cost), sub: "Total invested" },
        ]}
      />

      <div className="grid flex-1 gap-px bg-border lg:grid-cols-[minmax(0,1fr)_380px] 2xl:grid-cols-[minmax(0,1fr)_440px]">
        <section className="min-w-0 bg-card">
          <div className={cn("flex items-center justify-between border-b border-border py-4", GUTTER)}>
            <h2 className="text-base font-semibold">Market</h2>
            <span className="text-xs text-muted-foreground">Prices in USD · tap a row to trade</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr className="[&>th]:py-2.5 [&>th]:font-medium">
                  <th className={cn("text-left", GUTTER)}>Asset</th>
                  <th className="px-4 text-right">Price</th>
                  <th className="px-4 text-right">24h</th>
                  <th className="hidden w-[24%] px-4 text-left md:table-cell">Trend</th>
                  <th className="hidden px-4 text-right sm:table-cell">Holding</th>
                  <th className={cn("hidden text-right xl:table-cell", GUTTER)}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {XSTOCKS.map((x) => {
                  const h = state.stocks[x.symbol] ?? 0
                  const active = isDesktop && x.symbol === symbol
                  return (
                    <tr
                      key={x.symbol}
                      onClick={() => select(x)}
                      className={cn("cursor-pointer transition-colors", active ? "bg-gold-soft/60" : "hover:bg-muted/40")}
                      aria-selected={active}
                    >
                      <td className={cn("py-3", GUTTER, active && "shadow-[inset_3px_0_0_var(--gold-bright)]")}>
                        <div className="flex min-w-0 items-center gap-3">
                          <Ticker x={x} />
                          <div className="min-w-0">
                            <div className="font-semibold">{x.symbol}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {x.name}
                              <span className="hidden lg:inline"> · {x.sector}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 text-right whitespace-nowrap">
                        <div className="font-semibold tabular">{formatUsd(x.price)}</div>
                        <div className="hidden text-xs text-muted-foreground tabular lg:block">≈ {formatLocal(x.price * market.usdRate, market)}</div>
                      </td>
                      <td className="px-4 text-right">
                        <Change v={x.change24h} />
                      </td>
                      <td className="hidden px-4 md:table-cell">
                        <Sparkline data={x.spark} color={x.change24h >= 0 ? "var(--success)" : "var(--terracotta)"} className="h-9" fill={false} />
                      </td>
                      <td className="hidden px-4 text-right whitespace-nowrap tabular sm:table-cell">
                        {h > 0 ? <span className="font-medium text-success">{h.toFixed(4)}</span> : <span className="text-muted-foreground">—</span>}
                      </td>
                      <td className={cn("hidden text-right xl:table-cell", GUTTER)}>
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              select(x, "buy")
                            }}
                            className="press rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                          >
                            Buy
                          </button>
                          <button
                            onClick={(e) => {
                              e.stopPropagation()
                              select(x, "sell")
                            }}
                            disabled={h <= 0}
                            className="press rounded-lg border border-border px-3 py-1.5 text-xs font-semibold hover:bg-muted disabled:opacity-40"
                          >
                            Sell
                          </button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          {!isDesktop && <div className={cn("border-t border-border py-5", GUTTER)}>{positions}</div>}
        </section>

        {isDesktop && (
          <aside className="min-w-0 bg-card">
            <div className={cn("sticky top-16 space-y-6 py-5", GUTTER)}>
              {ticket}
              <div className="border-t border-border pt-5">{positions}</div>
            </div>
          </aside>
        )}
      </div>

      {!isDesktop && (
        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="max-h-[92dvh] gap-0 overflow-y-auto rounded-2xl p-5">
            <DialogTitle className="sr-only">
              {side === "buy" ? "Buy" : "Sell"} {selected.symbol}
            </DialogTitle>
            <DialogDescription className="sr-only">Trade {selected.name} with USDC</DialogDescription>
            {ticket}
          </DialogContent>
        </Dialog>
      )}
      <Toast message={toast} onDone={() => setToast(null)} />
    </div>
  )
}
