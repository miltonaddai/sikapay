import { useMemo, useState } from "react"
import { ArrowLeftRight, HandCoins, Landmark, LineChart, QrCode, Receipt, Search, ShieldCheck } from "lucide-react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { GUTTER, KpiStrip, PageHeader, Pill, useMediaQuery } from "@/components/ui-bits"
import { useSandbox, type ActivityItem, type ActivityType } from "@/lib/store"
import { formatLocal, formatUsd, type Market } from "@/data/markets"
import { cn } from "@/lib/utils"

const FILTERS: { id: "all" | ActivityType; label: string }[] = [
  { id: "all", label: "All" },
  { id: "qr", label: "QR payments" },
  { id: "sweep", label: "Auto-park" },
  { id: "swap", label: "Swaps" },
  { id: "xstock", label: "xStocks" },
  { id: "loan", label: "Loans" },
  { id: "lend", label: "Lending" },
]

const TYPE_LABEL: Record<ActivityType, string> = { qr: "QR payment", sweep: "Auto-park", swap: "Swap", xstock: "xStock", loan: "Loan", lend: "Lending" }

const ICON: Record<ActivityType, { icon: typeof QrCode; cls: string }> = {
  qr: { icon: QrCode, cls: "bg-gold-soft text-gold" },
  sweep: { icon: ShieldCheck, cls: "bg-mint-soft text-success" },
  swap: { icon: ArrowLeftRight, cls: "bg-muted text-foreground" },
  xstock: { icon: LineChart, cls: "bg-terracotta-soft text-terracotta" },
  loan: { icon: Landmark, cls: "bg-gold-soft text-gold" },
  lend: { icon: HandCoins, cls: "bg-mint-soft text-success" },
}

function amountText(a: ActivityItem, market: Market) {
  if (a.type === "qr" && a.localAmount !== undefined) return "+" + formatLocal(a.localAmount, market)
  if (a.assetAmount !== undefined) {
    const digits = a.asset?.endsWith("x") ? 4 : 2
    return `${a.assetAmount.toLocaleString("en-US", { maximumFractionDigits: digits })} ${a.asset ?? ""}`
  }
  return formatUsd(a.usd)
}

function ReceiptView({ item }: { item: ActivityItem }) {
  const { market, merchant, provider } = useSandbox()
  return (
    <>
      <div className="hero-forest p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-[#FBF8F1]">
          <Receipt className="size-4 text-[#F5B731]" /> Digital receipt
        </div>
        <div className="mt-1 font-mono text-xs text-[#FBF8F1]/65">{item.ref}</div>
        <div className="mt-4 truncate text-3xl font-bold text-[#FBF8F1] tabular">{amountText(item, market)}</div>
        <div className="truncate text-sm text-[#F5B731]">{item.title}</div>
      </div>
      <div className="p-6">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-sm font-semibold">Details</span>
          <Pill tone="mint" className="capitalize">
            {item.status}
          </Pill>
        </div>
        <dl className="divide-y divide-dashed divide-border text-sm">
          {[
            ["Type", TYPE_LABEL[item.type]],
            ["Merchant", merchant?.businessName ?? ""],
            ["Rail", provider.name],
            ["Date", new Date(item.at).toLocaleString()],
            ["USD value", formatUsd(item.usd)],
            ...Object.entries(item.meta),
          ].map(([k, v]) => (
            <div key={k} className="flex items-start justify-between gap-4 py-2.5">
              <dt className="shrink-0 text-muted-foreground">{k}</dt>
              <dd className="min-w-0 text-right font-medium break-words tabular">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-5 text-center text-xs text-muted-foreground">SikaPay sandbox receipt · simulated transaction</p>
      </div>
    </>
  )
}

export default function ActivityPage() {
  const { state, market, merchant } = useSandbox()
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  const [filter, setFilter] = useState<"all" | ActivityType>("all")
  const [q, setQ] = useState("")
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [sheetOpen, setSheetOpen] = useState(false)

  const items = useMemo(
    () =>
      state.activity
        .filter((a) => filter === "all" || a.type === filter)
        .filter((a) => !q || (a.title + " " + a.subtitle + " " + a.ref).toLowerCase().includes(q.toLowerCase())),
    [state.activity, filter, q],
  )
  const selected = items.find((a) => a.id === selectedId) ?? (isDesktop ? items[0] : undefined)

  const qr = state.activity.filter((a) => a.type === "qr")
  const qrUsd = qr.reduce((s, a) => s + a.usd, 0)
  const swept = state.activity.filter((a) => a.type === "sweep").reduce((s, a) => s + a.usd, 0)

  const groups = useMemo(() => {
    const map = new Map<string, ActivityItem[]>()
    for (const a of items) {
      const key = new Date(a.at).toLocaleDateString(undefined, { weekday: "long", month: "short", day: "numeric" })
      map.set(key, [...(map.get(key) ?? []), a])
    }
    return [...map.entries()]
  }, [items])

  const open = (a: ActivityItem) => {
    setSelectedId(a.id)
    if (!isDesktop) setSheetOpen(true)
  }

  return (
    <div className="animate-rise flex flex-1 flex-col">
      <PageHeader title="Activity" description="Every sale, sweep, swap, trade and loan, with a digital receipt for each." />
      <KpiStrip
        items={[
          { label: "QR payments", value: qr.length, sub: "Verified sales", accent: true },
          { label: "QR volume", value: formatLocal(qrUsd * market.usdRate, market), sub: `≈ ${formatUsd(qrUsd)}` },
          { label: "Auto-parked", value: <span className="text-success">{formatUsd(swept)}</span>, sub: `${merchant?.autoParkPct}% of each sale` },
          { label: "Ledger entries", value: state.activity.length, sub: "All types" },
        ]}
      />

      <div className="grid flex-1 gap-px bg-border lg:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_460px]">
        <section className="min-w-0 bg-card">
          <div className={cn("flex flex-col gap-3 border-b border-border py-4 xl:flex-row xl:items-center xl:justify-between", GUTTER)}>
            <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
              {FILTERS.map((f) => (
                <button
                  key={f.id}
                  onClick={() => setFilter(f.id)}
                  className={cn("press shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold", filter === f.id ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <label className="relative block xl:w-80">
              <span className="sr-only">Search receipts</span>
              <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search item, payer or reference" className="field h-10 pl-10" />
            </label>
          </div>

          {groups.length === 0 && <div className="p-10 text-center text-sm text-muted-foreground">No matching activity. Accept a QR payment on the terminal to see receipts here.</div>}

          {groups.length > 0 && (
            <div className={cn("hidden grid-cols-[minmax(0,1fr)_120px_120px_90px_150px] gap-4 border-b border-border bg-muted/50 py-2.5 text-xs font-medium text-muted-foreground xl:grid", GUTTER)}>
              <span>Description</span>
              <span>Type</span>
              <span>Reference</span>
              <span>Time</span>
              <span className="text-right">Amount</span>
            </div>
          )}

          {groups.map(([day, list]) => (
            <div key={day}>
              <div className={cn("border-b border-border bg-muted/30 py-2 text-xs font-medium text-muted-foreground", GUTTER)}>{day}</div>
              <ul className="divide-y divide-border border-b border-border">
                {list.map((a) => {
                  const { icon: Icon, cls } = ICON[a.type]
                  const active = isDesktop && selected?.id === a.id
                  return (
                    <li key={a.id}>
                      <button
                        onClick={() => open(a)}
                        aria-current={active || undefined}
                        className={cn(
                          "grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3 text-left transition-colors xl:grid-cols-[minmax(0,1fr)_120px_120px_90px_150px]",
                          GUTTER,
                          active ? "bg-gold-soft/60 shadow-[inset_3px_0_0_var(--gold-bright)]" : "hover:bg-muted/50",
                        )}
                      >
                        <span className="flex min-w-0 items-center gap-3">
                          <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", cls)}>
                            <Icon className="size-4" />
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{a.title}</span>
                            <span className="block truncate text-xs text-muted-foreground">{a.subtitle}</span>
                          </span>
                        </span>
                        <span className="hidden text-xs text-muted-foreground xl:block">{TYPE_LABEL[a.type]}</span>
                        <span className="hidden truncate font-mono text-xs text-muted-foreground xl:block">{a.ref}</span>
                        <span className="hidden text-xs text-muted-foreground tabular xl:block">{new Date(a.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
                        <span className="min-w-0 text-right">
                          <span className={cn("block truncate text-sm font-semibold tabular", a.type === "qr" && "text-success")}>{amountText(a, market)}</span>
                          <span className="block text-[11px] text-muted-foreground capitalize xl:hidden">
                            {a.status} · {new Date(a.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </section>

        {isDesktop && (
          <aside className="min-w-0 bg-card">
            <div className="sticky top-16">{selected ? <ReceiptView item={selected} /> : <div className="p-10 text-center text-sm text-muted-foreground">Select an entry to see its receipt.</div>}</div>
          </aside>
        )}
      </div>

      {!isDesktop && (
        <Sheet open={sheetOpen && !!selected} onOpenChange={setSheetOpen}>
          <SheetContent side="bottom" className="max-h-[90dvh] gap-0 overflow-y-auto rounded-t-3xl p-0 [&>[data-slot=sheet-close]]:text-[#FBF8F1] [&>[data-slot=sheet-close]]:hover:bg-white/10">
            <SheetHeader className="sr-only">
              <SheetTitle>Digital receipt</SheetTitle>
              <SheetDescription>{selected?.ref}</SheetDescription>
            </SheetHeader>
            {selected && <ReceiptView item={selected} />}
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}
