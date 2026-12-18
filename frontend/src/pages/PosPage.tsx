import { useEffect, useMemo, useState } from "react"
import { Link } from "react-router-dom"
import { ArrowRight, Check, Copy, Delete, Phone, QrCode as QrIcon, Receipt, ShieldCheck, Smartphone, Sparkles, Tag } from "lucide-react"
import { QrCode } from "@/components/QrCode"
import { ProviderDot } from "@/components/brand"
import { GUTTER, KpiStrip, Pill, useAnimatedNumber, useMediaQuery } from "@/components/ui-bits"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useSandbox, type ActivityItem } from "@/lib/store"
import { formatLocal, formatUsd } from "@/data/markets"
import { cn } from "@/lib/utils"

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", "del"]
const LABELS = ["Plantains", "Tomato crate", "Fabric", "Yam", "Fish", "Onions"]

type Phase = "idle" | "waiting" | "paid"

export default function PosPage() {
  const { merchant, market, provider, state, receivePayment } = useSandbox()
  const isDesktop = useMediaQuery("(min-width: 1024px)")
  const [raw, setRaw] = useState("")
  const [label, setLabel] = useState("")
  const [phase, setPhase] = useState<Phase>("idle")
  const [receipt, setReceipt] = useState<ActivityItem | null>(null)
  const [copied, setCopied] = useState(false)
  const [bump, setBump] = useState(0)
  const [sheetOpen, setSheetOpen] = useState(false)

  const amount = Number(raw || "0")
  const parkPct = merchant?.autoParkPct ?? 0
  const park = parkPct / 100
  const usd = amount / market.usdRate
  const parkedUsd = usd * park
  const localKeep = amount * (1 - park)
  const localBal = useAnimatedNumber(state.localBalance)
  const usdcBal = useAnimatedNumber(state.crypto.USDC)

  const qrValue = useMemo(() => {
    const params = new URLSearchParams({
      merchant: merchant?.businessName ?? "",
      phone: merchant?.phone ?? "",
      provider: provider.name,
      amount: amount.toFixed(market.decimals),
      currency: market.currency,
      country: market.code,
    })
    return `sikapay://pay?${params.toString()}`
  }, [merchant, provider, amount, market])

  const ussd =
    provider.ussd === "QR"
      ? "SnapScan QR"
      : provider.ussd === "EFT"
        ? `Pay ${provider.name}`
        : `${provider.ussd.replace("#", "")}*${(merchant?.phone ?? "").replace(/\D/g, "")}#`

  const resetIfPaid = () => {
    if (phase === "paid") {
      setPhase("idle")
      setReceipt(null)
    }
  }

  const press = (k: string) => {
    if (phase === "waiting") return
    resetIfPaid()
    setBump((b) => b + 1)
    if (k === "del") return setRaw((r) => r.slice(0, -1))
    setRaw((r) => {
      if (k === "." && (market.decimals === 0 || r.includes("."))) return r
      const next = r === "" && k === "." ? "0." : r === "0" && k !== "." ? k : r + k
      const [, dec] = next.split(".")
      if (dec && dec.length > market.decimals) return r
      if (next.replace(".", "").length > 9) return r
      return next
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable) return
      if (/^[0-9.]$/.test(e.key)) press(e.key)
      if (e.key === "Backspace") press("del")
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  })

  const simulate = () => {
    if (amount <= 0) return
    setPhase("waiting")
    setTimeout(() => {
      const item = receivePayment(amount, label)
      setReceipt(item)
      setPhase("paid")
    }, 1100)
  }

  const newSale = () => {
    setRaw("")
    setLabel("")
    setReceipt(null)
    setPhase("idle")
    setSheetOpen(false)
  }

  const setPreset = (p: number) => {
    if (phase === "waiting") return
    setRaw(String(p))
    setBump((b) => b + 1)
    resetIfPaid()
  }

  const today = state.activity.filter((a) => a.type === "qr" && Date.now() - +new Date(a.at) < 86_400_000)
  const todayUsd = today.reduce((s, a) => s + a.usd, 0)

  const panel = (flush: boolean) => (
    <PaymentPanel
      flush={flush}
      amount={amount}
      label={label}
      phase={phase}
      receipt={receipt}
      qrValue={qrValue}
      ussd={ussd}
      copied={copied}
      onCopy={() => {
        navigator.clipboard?.writeText(ussd).catch(() => {})
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      }}
      onSimulate={simulate}
      onNewSale={newSale}
    />
  )

  return (
    <div className="animate-rise flex flex-1 flex-col">
      <KpiStrip
        items={[
          { label: "Today's QR sales", value: formatLocal(todayUsd * market.usdRate, market), sub: `≈ ${formatUsd(todayUsd)}`, accent: true },
          { label: "Sales today", value: today.length, sub: "Verified QR payments" },
          { label: `${market.currency} balance`, value: formatLocal(localBal, market), sub: provider.name },
          { label: "USDC vault", value: <span className="text-success">{formatUsd(usdcBal)}</span>, sub: `Auto-park ${parkPct}%` },
        ]}
      />

      <div className="grid flex-1 gap-px bg-border lg:grid-cols-[minmax(0,1fr)_380px] xl:grid-cols-[minmax(0,1fr)_440px] 2xl:grid-cols-[minmax(0,1fr)_460px_minmax(0,380px)]">
        {/* Keypad */}
        <section className={cn("min-w-0 bg-card py-5 lg:py-7", GUTTER)}>
          <div className="mx-auto w-full max-w-[640px]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h1 className="text-lg font-semibold sm:text-xl">Enter amount</h1>
              <Pill tone="mint">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald" /> Terminal online
              </Pill>
            </div>

            <div className="rounded-2xl bg-muted px-4 py-5 text-center sm:py-8">
              <div className="text-xs font-medium text-muted-foreground">
                {market.country} · {market.currency}
              </div>
              <div key={bump} className="animate-bump mt-1 truncate text-[2.75rem] leading-tight font-bold tracking-tight tabular sm:text-6xl 2xl:text-7xl">
                {market.symbol !== "CFA" && <span className="mr-1 text-[0.55em] align-[0.35em] text-gold">{market.symbol}</span>}
                {raw === "" ? (market.decimals ? "0.00" : "0") : raw}
                {market.symbol === "CFA" && <span className="ml-2 text-[0.45em] text-gold">CFA</span>}
              </div>
              <div className="mt-1 text-sm text-muted-foreground tabular">≈ {formatUsd(usd)} USDC</div>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {market.presets.map((p) => (
                <button
                  key={p}
                  onClick={() => setPreset(p)}
                  className={cn(
                    "press truncate rounded-lg border px-2 py-2 text-sm font-semibold tabular",
                    amount === p ? "border-gold bg-gold-soft text-foreground" : "border-border bg-card hover:bg-muted",
                  )}
                >
                  {formatLocal(p, market).replace(/\.00(?=\s|$)/, "")}
                </button>
              ))}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 sm:gap-2.5">
              {KEYS.map((k) => (
                <button
                  key={k}
                  onClick={() => press(k)}
                  className={cn(
                    "press grid h-14 place-items-center rounded-xl text-2xl font-semibold tabular sm:h-16",
                    k === "del" ? "bg-terracotta-soft text-terracotta" : "bg-muted text-foreground hover:bg-secondary/70 active:bg-gold-soft",
                  )}
                  aria-label={k === "del" ? "Delete" : k}
                >
                  {k === "del" ? <Delete className="size-6" /> : k}
                </button>
              ))}
            </div>

            <div className="mt-4 grid gap-4 xl:grid-cols-2">
              <div className="min-w-0">
                <label className="relative block">
                  <span className="sr-only">Item label</span>
                  <Tag className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Item label (optional)" className="field pl-10" />
                </label>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {LABELS.map((l) => (
                    <button
                      key={l}
                      onClick={() => setLabel(label === l ? "" : l)}
                      className={cn("press rounded-full px-3 py-1 text-xs font-medium", label === l ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground")}
                    >
                      {l}
                    </button>
                  ))}
                </div>
              </div>

              <div className="min-w-0 rounded-xl border border-border p-3.5">
                <div className="flex items-center justify-between text-xs font-medium">
                  <span className="flex items-center gap-1.5 text-muted-foreground">
                    <Sparkles className="size-3.5 text-gold" /> Auto-park split
                  </span>
                  <Link to="/treasury" className="font-semibold text-gold hover:underline">
                    {parkPct}% to USDC
                  </Link>
                </div>
                <div className="mt-2.5 flex h-2 overflow-hidden rounded-full bg-muted">
                  <div className="bg-forest transition-all duration-500 dark:bg-mint" style={{ width: `${100 - parkPct}%` }} />
                  <div className="bg-gold-bright transition-all duration-500" style={{ width: `${parkPct}%` }} />
                </div>
                <div className="mt-2.5 flex justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="text-xs text-muted-foreground">Stays in {market.currency}</div>
                    <div className="truncate font-semibold tabular">{formatLocal(localKeep, market)}</div>
                  </div>
                  <div className="min-w-0 text-right">
                    <div className="text-xs text-muted-foreground">Parked in USDC</div>
                    <div className="truncate font-semibold text-success tabular">{formatUsd(parkedUsd)}</div>
                  </div>
                </div>
              </div>
            </div>

            {!isDesktop && (
              <button
                onClick={() => setSheetOpen(true)}
                disabled={amount <= 0}
                className="press mt-4 flex h-13 w-full items-center justify-center gap-2 rounded-xl bg-primary py-3.5 text-base font-semibold text-primary-foreground shadow-sm disabled:opacity-40"
              >
                <QrIcon className="size-5" />
                {amount > 0 ? `Charge ${formatLocal(amount, market)}` : "Enter an amount to charge"}
              </button>
            )}
          </div>
        </section>

        {isDesktop && panel(true)}

        {/* Live feed */}
        <section className="min-w-0 bg-card lg:col-span-2 2xl:col-span-1">
          <div className={cn("flex items-center justify-between gap-3 border-b border-border py-4", GUTTER)}>
            <div>
              <h2 className="text-base font-semibold">Today's sales</h2>
              <p className="text-xs text-muted-foreground">Live as customers pay</p>
            </div>
            <Link to="/activity" className="flex items-center gap-1 text-sm font-medium text-gold hover:underline">
              All activity <ArrowRight className="size-3.5" />
            </Link>
          </div>
          {today.length === 0 ? (
            <div className={cn("py-10 text-center text-sm text-muted-foreground", GUTTER)}>No sales yet today. Charge your first customer.</div>
          ) : (
            <ul className="grid lg:grid-cols-2 2xl:grid-cols-1">
              {today.slice(0, 10).map((a) => (
                <li key={a.id} className={cn("flex items-center gap-3 border-b border-border py-3", GUTTER)}>
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-gold-soft text-gold">
                    <QrIcon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold">{a.title}</div>
                    <div className="truncate text-xs text-muted-foreground">
                      {a.meta.Payer} · {new Date(a.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold text-success tabular">+{formatLocal(a.localAmount ?? 0, market)}</div>
                    <div className="text-[11px] text-muted-foreground tabular">{formatUsd(a.usd * park)} parked</div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {!isDesktop && (
        <Sheet open={sheetOpen} onOpenChange={(o) => phase !== "waiting" && setSheetOpen(o)}>
          <SheetContent side="bottom" className="max-h-[94dvh] overflow-y-auto rounded-t-3xl border-0 bg-transparent p-0 shadow-none" showCloseButton={false}>
            <SheetHeader className="sr-only">
              <SheetTitle>Scan to pay</SheetTitle>
              <SheetDescription>Show this QR code to your customer</SheetDescription>
            </SheetHeader>
            <div className="mx-auto w-full max-w-md">
              <div className="mx-auto mb-2 h-1.5 w-10 rounded-full bg-white/60" />
              {panel(false)}
            </div>
          </SheetContent>
        </Sheet>
      )}
    </div>
  )
}

function PaymentPanel({
  flush,
  amount,
  label,
  phase,
  receipt,
  qrValue,
  ussd,
  copied,
  onCopy,
  onSimulate,
  onNewSale,
}: {
  flush: boolean
  amount: number
  label: string
  phase: Phase
  receipt: ActivityItem | null
  qrValue: string
  ussd: string
  copied: boolean
  onCopy: () => void
  onSimulate: () => void
  onNewSale: () => void
}) {
  const { merchant, market, provider } = useSandbox()
  return (
    <section className={cn("hero-forest relative flex min-w-0 flex-col overflow-hidden", flush ? "px-6 py-7 xl:px-8" : "rounded-t-3xl p-5 pb-6")}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#F5B731]">Scan to pay</div>
          <h2 className="truncate text-lg font-semibold">{merchant?.businessName}</h2>
          <div className="truncate text-xs text-[#FBF8F1]/65">
            {merchant?.category} · {market.country}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-xs font-medium">
          <ProviderDot color={provider.color} />
          {provider.name}
        </div>
      </div>

      <div className={cn("relative mx-auto mt-6 w-full", flush ? "max-w-[320px] 2xl:max-w-[340px]" : "max-w-[300px]")}>
        <div className="relative overflow-hidden rounded-2xl bg-white p-4 shadow-xl shadow-black/20">
          <div className="relative">
            <QrCode value={qrValue} className={cn("aspect-square w-full transition-opacity", amount <= 0 && "opacity-30")} />
            {phase === "idle" && amount > 0 && (
              <div className="animate-scan-beam pointer-events-none absolute inset-x-2 h-1 rounded-full bg-gradient-to-r from-transparent via-[#F5B731] to-transparent shadow-[0_0_14px_3px_rgba(245,183,49,0.5)]" />
            )}
            {amount > 0 && (
              <div className="absolute top-1/2 left-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-lg bg-[#0A4D3C] text-sm font-extrabold text-[#F5B731] ring-[3px] ring-white">S</div>
            )}
            {amount <= 0 && phase === "idle" && (
              <div className="absolute inset-0 grid place-items-center">
                <div className="rounded-xl bg-white/95 px-4 py-2.5 text-center text-sm font-semibold text-[#0A4D3C] shadow">Enter an amount</div>
              </div>
            )}
            {phase === "waiting" && (
              <div className="absolute inset-0 grid place-items-center bg-white/85 backdrop-blur-sm">
                <div className="flex flex-col items-center gap-3">
                  <div className="size-10 animate-spin rounded-full border-4 border-[#F5B731]/30 border-t-[#0A4D3C]" />
                  <div className="text-sm font-semibold text-[#0A4D3C]">Waiting for {provider.name}…</div>
                </div>
              </div>
            )}
            {phase === "paid" && receipt && (
              <div className="absolute inset-0 grid place-items-center overflow-hidden bg-white/92 backdrop-blur-sm">
                {[0, 0.4, 0.8].map((d) => (
                  <span key={d} className="animate-ripple absolute size-36 rounded-full border-4 border-[#10B981]/40" style={{ animationDelay: `${d}s` }} />
                ))}
                <div className="relative flex flex-col items-center px-4 text-center">
                  <div className="animate-pop grid size-16 place-items-center rounded-full bg-[#10B981] shadow-lg shadow-[#10B981]/40">
                    <svg viewBox="0 0 24 24" className="size-8" fill="none" aria-hidden>
                      <path d="M5 12.5l4.5 4.5L19 7.5" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="check-draw" />
                    </svg>
                  </div>
                  <div className="mt-3 text-sm font-semibold text-[#0A4D3C]">Payment received</div>
                  <div className="text-2xl font-bold text-[#13201A] tabular">{formatLocal(receipt.localAmount ?? 0, market)}</div>
                  <div className="mt-1 text-xs text-[#66706B]">
                    {receipt.meta["Parked to USDC"]} parked · {receipt.ref}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 text-center">
          <div className="text-xs text-[#FBF8F1]/65">{amount > 0 ? "Customer pays" : "Amount"}</div>
          <div className="truncate text-3xl font-bold tabular">{formatLocal(amount, market)}</div>
          {label && <div className="mt-0.5 truncate text-sm text-[#F5B731]">{label}</div>}
        </div>
      </div>

      <div className={cn("mt-6 grid gap-2", !flush && "sm:grid-cols-2")}>
        <div className="flex min-w-0 items-center gap-3 rounded-xl bg-white/8 p-3 ring-1 ring-white/10">
          <Smartphone className="size-4 shrink-0 text-[#F5B731]" />
          <div className="min-w-0">
            <div className="text-[11px] text-[#FBF8F1]/60">{provider.name} number</div>
            <div className="truncate text-sm font-semibold tabular">
              {market.dial} {merchant?.phone}
            </div>
          </div>
        </div>
        <button onClick={onCopy} className="press flex min-w-0 items-center gap-3 rounded-xl bg-white/8 p-3 text-left ring-1 ring-white/10 hover:bg-white/12">
          <Phone className="size-4 shrink-0 text-[#F5B731]" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] text-[#FBF8F1]/60">USSD fallback</div>
            <div className="truncate font-mono text-sm font-semibold">{ussd}</div>
          </div>
          {copied ? <Check className="size-4 shrink-0 text-[#6EE7B7]" /> : <Copy className="size-4 shrink-0 text-[#FBF8F1]/50" />}
        </button>
      </div>

      <div className={cn("mt-4", flush && "mt-auto pt-4")}>
        {phase === "paid" ? (
          <div className="grid grid-cols-2 gap-2">
            <button onClick={onNewSale} className="press flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F5B731] text-sm font-semibold text-[#0A4D3C]">
              <QrIcon className="size-4" /> New sale
            </button>
            <Link to="/activity" className="press flex h-12 items-center justify-center gap-1.5 rounded-xl bg-white/10 text-sm font-semibold text-[#FBF8F1] hover:bg-white/15">
              <Receipt className="size-4" /> Receipt <ArrowRight className="size-3.5" />
            </Link>
          </div>
        ) : (
          <button
            onClick={onSimulate}
            disabled={amount <= 0 || phase === "waiting"}
            className="press flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#F5B731] text-sm font-semibold text-[#0A4D3C] shadow-lg shadow-black/15 hover:bg-[#FFC94D] disabled:opacity-40"
          >
            <Sparkles className="size-4" /> Simulate customer payment
          </button>
        )}
        <div className="mt-3 flex items-start justify-center gap-1.5 text-center text-[11px] text-[#FBF8F1]/55">
          <ShieldCheck className="mt-px size-3.5 shrink-0" /> QR encodes your {provider.name} number, amount and currency
        </div>
      </div>
    </section>
  )
}
