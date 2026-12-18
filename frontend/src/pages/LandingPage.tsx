import { useMemo, useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { ArrowRight, ArrowUpRight, Banknote, Check, ChevronDown, Landmark, LineChart, Menu, Phone, QrCode as QrIcon, Smartphone, Sparkles, Vault } from "lucide-react"
import { Flag, Logo, ProviderDot } from "@/components/brand"
import { QrCode } from "@/components/QrCode"
import { InflationChart } from "@/components/InflationChart"
import { ThemeToggle } from "@/components/layout/AppLayout"
import { RangeSlider, Sparkline } from "@/components/ui-bits"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { useSandbox } from "@/lib/store"
import { MARKETS, fakePhoneFor, formatLocal, marketByCode, type CountryCode } from "@/data/markets"
import { PRESETS, XSTOCKS } from "@/data/assets"
import { cn } from "@/lib/utils"

/** Landing-page gutter: wider than the app's, so the edges breathe on big screens. */
const G = "px-5 sm:px-8 lg:px-12 2xl:px-20"

const LINKS = [
  { href: "#features", label: "Features" },
  { href: "#how", label: "How it works" },
  { href: "#shield", label: "Inflation shield" },
  { href: "#markets", label: "Markets" },
  { href: "#faq", label: "FAQ" },
]

const FAQ = [
  { q: "Is this real money?", a: "No. SikaPay runs in sandbox mode: every balance, payment, swap, trade and loan is simulated and stored only in your browser. Nothing is charged and no real accounts are touched." },
  { q: "Do my customers need a special app?", a: "No. Customers scan the QR with the mobile money app they already use, or dial the USSD code on any phone, including basic feature phones." },
  { q: "What is auto-park?", a: "You choose a percentage, say 40%. That share of every sale is converted to USDC, a digital dollar, the moment it lands. The rest stays in your local wallet for daily spending." },
  { q: "What are xStocks?", a: "Tokenized versions of global stocks and ETFs such as NVIDIA, Apple or the S&P 500. You can buy fractions from $1 with the USDC you've parked, without a foreign brokerage account." },
  { q: "How does borrowing work?", a: "Your verified QR sales build a cashflow score. Combined with your USDC and xStock collateral, it sets how much you can borrow. Loans can be paid straight to your mobile money number." },
  { q: "Which countries are supported?", a: "The sandbox covers Ghana, Kenya, Nigeria, Senegal, Côte d'Ivoire, South Africa and Uganda, each with its local currency and popular payment rails." },
]

const RAILS = Array.from(new Map(MARKETS.flatMap((m) => m.providers).map((p) => [p.name, p])).values())

function Eyebrow({ children, light }: { children: string; light?: boolean }) {
  return <div className={cn("eyebrow", light ? "text-[#F5B731]" : "text-gold")}>{children}</div>
}

function SectionHead({ eyebrow, title, text, aside }: { eyebrow: string; title: string; text?: string; aside?: React.ReactNode }) {
  return (
    <div className={cn("grid gap-6 border-b border-border py-14 sm:py-20 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-16", G)}>
      <div>
        <Eyebrow>{eyebrow}</Eyebrow>
        <h2 className="mt-4 max-w-4xl text-3xl leading-[1.05] font-bold sm:text-5xl 2xl:text-6xl">{title}</h2>
      </div>
      <div className="lg:pb-1">
        {text && <p className="max-w-xl text-base text-muted-foreground sm:text-lg">{text}</p>}
        {aside}
      </div>
    </div>
  )
}

// The mockup uses the FAKE sandbox number (fakePhoneFor in data/markets.ts).
const TYPED_PHONE = fakePhoneFor("GH").replace(/\s/g, "")

function PhoneMockup() {
  const qr = useMemo(() => `sikapay://pay?merchant=Demo+Makola+Produce&phone=${encodeURIComponent(TYPED_PHONE)}&provider=MTN+MoMo&amount=120.00&currency=GHS&country=GH`, [])
  return (
    <div className="relative mx-auto w-full max-w-[420px] px-6 py-6 sm:px-12">
      <div className="relative mx-auto w-[248px] rounded-[2.6rem] bg-[#0B1511] p-2.5 shadow-[0_50px_100px_-30px_rgba(0,0,0,0.6)] ring-1 ring-white/10 sm:w-[276px] 2xl:w-[300px]">
        <div className="absolute top-3.5 left-1/2 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-[#0B1511]" />
        <div className="overflow-hidden rounded-[2.1rem] bg-[#FBF8F1] px-4 pt-10 pb-5 text-[#13201A]">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <div className="text-[10px] font-medium text-[#A86F0A]">Scan to pay</div>
              <div className="truncate text-sm font-semibold">Demo Makola Produce</div>
            </div>
            <span className="flex items-center gap-1 rounded-full bg-[#0A4D3C] px-2 py-0.5 text-[10px] font-medium text-white">
              <ProviderDot color="#F5B731" className="size-1.5" /> MTN MoMo
            </span>
          </div>
          <div className="relative mt-4 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5">
            <QrCode value={qr} className="aspect-square w-full" />
            <div className="animate-scan-beam pointer-events-none absolute inset-x-3 h-1 rounded-full bg-gradient-to-r from-transparent via-[#F5B731] to-transparent shadow-[0_0_12px_3px_rgba(245,183,49,0.5)]" />
            <div className="absolute top-1/2 left-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-md bg-[#0A4D3C] text-xs font-extrabold text-[#F5B731] ring-2 ring-white">S</div>
          </div>
          <div className="mt-3 text-center">
            <div className="text-[10px] text-[#66706B]">Customer pays</div>
            <div className="text-2xl font-bold tabular">₵120.00</div>
            <div className="text-[11px] text-[#A86F0A]">Tomato crate × 2</div>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl bg-[#F1EEE6] p-2.5">
            <Phone className="size-3.5 text-[#A86F0A]" />
            <div className="font-mono text-[11px]">*170*{TYPED_PHONE}#</div>
          </div>
        </div>
      </div>

      <div className="animate-float absolute top-[28%] left-0 w-[176px] rounded-2xl bg-white p-3 text-[#13201A] shadow-2xl shadow-black/30">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 shrink-0 place-items-center rounded-full bg-[#10B981] text-white">
            <Check className="size-4" strokeWidth={3} />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] text-[#66706B]">Payment received</div>
            <div className="text-sm font-bold tabular">+₵120.00</div>
          </div>
        </div>
      </div>
      <div className="animate-float-slow absolute right-0 bottom-[12%] w-[184px] rounded-2xl bg-white p-3 text-[#13201A] shadow-2xl shadow-black/30">
        <div className="flex items-center justify-between text-[11px] text-[#66706B]">
          <span>Auto-parked</span>
          <span className="font-semibold text-[#A86F0A]">40%</span>
        </div>
        <div className="mt-0.5 text-sm font-bold text-[#0B815A] tabular">+$3.12 USDC</div>
        <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-[#F1EEE6]">
          <div className="w-[60%] bg-[#0A4D3C]" />
          <div className="w-[40%] bg-[#F5B731]" />
        </div>
      </div>
    </div>
  )
}

function ShieldDemo() {
  const [code, setCode] = useState<CountryCode>("GH")
  const [pct, setPct] = useState(40)
  const m = marketByCode(code)
  const base = m.presets[4] * 10
  const local = base * (1 - m.depreciation)
  const mixed = base * ((1 - pct / 100) * (1 - m.depreciation) + pct / 100)
  const markets = MARKETS.filter((x) => x.code !== "CI")

  return (
    <div className="grid gap-px border-b border-border bg-border lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] 2xl:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]">
      <div className={cn("min-w-0 bg-background py-10 lg:py-14", G)}>
        <div className="text-sm font-medium">Your market</div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {markets.map((x) => (
            <button
              key={x.code}
              onClick={() => setCode(x.code)}
              aria-pressed={code === x.code}
              className={cn("press flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-sm font-medium", code === x.code ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:bg-muted")}
            >
              <Flag code={x.code} /> {x.currency}
            </button>
          ))}
        </div>
        <div className="mt-8 flex items-center justify-between text-sm">
          <span className="font-medium">Auto-park into USDC</span>
          <span className="rounded-md bg-gold-soft px-2 py-0.5 font-bold text-gold tabular">{pct}%</span>
        </div>
        <div className="mt-3">
          <RangeSlider value={pct} min={0} max={100} onChange={setPct} ariaLabel="Auto-park percentage" />
        </div>
        <dl className="mt-8 divide-y divide-border border-y border-border">
          <div className="flex items-center justify-between gap-3 py-4">
            <dt className="text-sm text-muted-foreground">{formatLocal(base, m)} kept in {m.currency}</dt>
            <dd className="text-xl font-bold text-terracotta tabular">{formatLocal(local, m)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-4">
            <dt className="text-sm text-muted-foreground">With SikaPay at {pct}%</dt>
            <dd className="text-xl font-bold text-success tabular">{formatLocal(mixed, m)}</dd>
          </div>
          <div className="flex items-center justify-between gap-3 py-4">
            <dt className="text-sm text-muted-foreground">Protected value</dt>
            <dd className="text-xl font-bold tabular">+{formatLocal(mixed - local, m)}</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs text-muted-foreground">
          Value in today's purchasing power after 12 months, using the sandbox estimate of ~{Math.round(m.depreciation * 100)}% yearly {m.currency} depreciation vs USD. Illustrative only.
        </p>
      </div>
      <div className={cn("min-w-0 bg-card py-10 lg:py-14", G)}>
        <div className="mb-2 text-sm font-medium">Purchasing power over 12 months</div>
        <InflationChart depreciation={m.depreciation} parkPct={pct} currency={m.currency} />
      </div>
    </div>
  )
}

export default function LandingPage() {
  const { merchant, signupPreset } = useSandbox()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const primaryTo = merchant ? "/pos" : "/signup"
  const primaryLabel = merchant ? "Open your terminal" : "Try the sandbox"

  return (
    <div className="min-h-dvh bg-background">
      {/* Nav */}
      <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-xl">
        <div className={cn("flex h-16 items-center justify-between gap-4", G)}>
          <div className="flex items-center gap-10">
            <Link to="/" aria-label="SikaPay home">
              <Logo />
            </Link>
            <nav className="hidden items-center gap-1 lg:flex" aria-label="Sections">
              {LINKS.map((l) => (
                <a key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
                  {l.label}
                </a>
              ))}
            </nav>
          </div>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link to={primaryTo} className="press hidden h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground sm:flex">
              {primaryLabel} <ArrowRight className="size-4" />
            </Link>
            <button onClick={() => setMenuOpen(true)} aria-label="Open menu" className="press grid size-9 place-items-center rounded-lg border border-border bg-card lg:hidden">
              <Menu className="size-4" />
            </button>
          </div>
        </div>
      </header>

      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent side="right" className="w-[86%] max-w-sm p-0">
          <SheetHeader className="border-b border-border p-4">
            <SheetTitle className="text-left">
              <Logo />
            </SheetTitle>
            <SheetDescription className="sr-only">Site navigation</SheetDescription>
          </SheetHeader>
          <nav className="flex flex-col p-2" aria-label="Sections">
            {LINKS.map((l) => (
              <a key={l.href} href={l.href} onClick={() => setMenuOpen(false)} className="rounded-lg px-3 py-3 text-base font-medium hover:bg-muted">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="mt-auto border-t border-border p-4">
            <Link to={primaryTo} className="press flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground">
              {primaryLabel} <ArrowRight className="size-4" />
            </Link>
          </div>
        </SheetContent>
      </Sheet>

      <main>
        {/* Hero: full-bleed split */}
        <section className="grid border-b border-border lg:min-h-[min(calc(100svh-4rem),960px)] lg:grid-cols-2">
          <div className="flex min-w-0 flex-col">
            <div className={cn("animate-rise flex flex-1 flex-col justify-center py-14 sm:py-20", G)}>
              <span className="inline-flex w-fit items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-muted-foreground">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald" /> Built for African market traders & farmers
              </span>
              <h1 className="mt-6 text-[2.75rem] leading-[1] font-bold tracking-tight sm:text-7xl xl:text-[5.5rem] 2xl:text-[6.5rem]">
                Get paid in mobile money. <span className="text-gold">Save in dollars.</span>
              </h1>
              <p className="mt-6 max-w-xl text-base text-muted-foreground sm:text-lg 2xl:max-w-2xl 2xl:text-xl">
                SikaPay turns any phone into a payment terminal. Show a QR, get paid by MoMo, M-Pesa, OPay or Wave, and automatically park part of every sale in USDC so inflation doesn't eat your profits.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link to={primaryTo} className="press flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-6 text-sm font-semibold text-primary-foreground hover:opacity-95">
                  {primaryLabel} <ArrowRight className="size-4" />
                </Link>
                <a href="#how" className="press flex h-12 items-center justify-center rounded-xl border border-border bg-card px-6 text-sm font-semibold hover:bg-muted">
                  See how it works
                </a>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-px border-t border-border bg-border sm:grid-cols-4">
              {[
                { k: "7", v: "African markets" },
                { k: String(RAILS.length), v: "Payment rails" },
                { k: "< 3s", v: "MoMo → USDC" },
                { k: "$1", v: "Min. xStock buy" },
              ].map((s, i) => (
                <div key={s.v} className={cn("bg-background py-5", i === 0 ? G : "px-5 sm:px-8")}>
                  <dt className="sr-only">{s.v}</dt>
                  <dd className="text-2xl font-bold tabular sm:text-3xl">{s.k}</dd>
                  <div className="text-xs text-muted-foreground sm:text-sm">{s.v}</div>
                </div>
              ))}
            </dl>
          </div>
          <div className="hero-forest relative flex min-h-[540px] items-center justify-center overflow-hidden lg:min-h-0">
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(rgba(251,248,241,0.08)_1px,transparent_1px)] [background-size:24px_24px]" />
            <div aria-hidden className="absolute -right-32 -bottom-32 size-[480px] rounded-full bg-[#F5B731]/15 blur-3xl" />
            <div className="relative w-full">
              <PhoneMockup />
            </div>
            <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 border-t border-white/10 px-5 py-3 text-xs text-[#FBF8F1]/60 sm:px-8 lg:px-12">
              <span className="flex items-center gap-2">
                <span className="size-1.5 animate-pulse-dot rounded-full bg-[#6EE7B7]" /> Live sandbox terminal
              </span>
              <span className="hidden sm:inline">Ghana · GHS · MTN MoMo</span>
            </div>
          </div>
        </section>

        {/* Rails */}
        <section className="flex items-center gap-6 border-b border-border py-5" aria-label="Supported payment rails">
          <p className={cn("hidden shrink-0 text-sm font-medium text-muted-foreground md:block", G, "pr-0 lg:pr-0 2xl:pr-0")}>Works with the wallets your customers use</p>
          <div className="relative min-w-0 flex-1 overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_6%,black_94%,transparent)]">
            <div className="animate-marquee flex w-max gap-8">
              {[...RAILS, ...RAILS].map((p, i) => (
                <span key={i} className="flex shrink-0 items-center gap-2 text-base font-semibold whitespace-nowrap text-foreground/80" aria-hidden={i >= RAILS.length}>
                  <ProviderDot color={p.color} className="size-2.5" /> {p.name}
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="scroll-mt-16">
          <SectionHead
            eyebrow="Everything in one app"
            title="From the first sale to your first investment."
            text="Accept payments, protect your savings, grow your money and get working capital, all from the phone in your apron."
          />
          <div className="grid gap-px border-b border-border bg-border md:grid-cols-2 xl:grid-cols-4">
            <FeatureCell icon={QrIcon} n="01" title="Accept with a QR" text="Type the amount, show the code. Customers pay from their own wallet, or dial USSD on a feature phone.">
              <div className="grid grid-cols-3 gap-1.5">
                {["1", "2", "3", "4", "5", "6"].map((k) => (
                  <div key={k} className="grid h-10 place-items-center rounded-lg bg-muted text-base font-semibold tabular">
                    {k}
                  </div>
                ))}
              </div>
            </FeatureCell>
            <FeatureCell icon={Vault} n="02" title="Auto-park in USDC" text="Pick a share of every sale to save as digital dollars, automatically, the moment it lands.">
              <div className="rounded-xl border border-border bg-card p-4">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>Stays local · 60%</span>
                  <span>USDC · 40%</span>
                </div>
                <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className="w-[60%] bg-forest dark:bg-mint" />
                  <div className="w-[40%] bg-gold-bright" />
                </div>
                <div className="mt-3 text-sm font-semibold text-success tabular">+$3.12 parked from ₵120</div>
              </div>
            </FeatureCell>
            <FeatureCell icon={LineChart} n="03" title="Invest from $1" text="Put parked USDC into tokenized NVIDIA, Apple, the S&P 500 and gold, in fractions.">
              <div className="divide-y divide-border rounded-xl border border-border bg-card">
                {XSTOCKS.slice(0, 3).map((x) => (
                  <div key={x.symbol} className="flex items-center gap-3 px-3 py-2">
                    <span className="w-12 text-xs font-semibold">{x.symbol}</span>
                    <Sparkline data={x.spark} color={x.change24h >= 0 ? "var(--success)" : "var(--terracotta)"} fill={false} className="h-6 flex-1" />
                    <span className={cn("w-12 text-right text-xs font-semibold tabular", x.change24h >= 0 ? "text-success" : "text-terracotta")}>
                      {x.change24h >= 0 ? "+" : ""}
                      {x.change24h.toFixed(1)}%
                    </span>
                  </div>
                ))}
              </div>
            </FeatureCell>
            <FeatureCell icon={Landmark} n="04" title="Borrow on your sales" text="Every QR payment builds your cashflow score. Get a micro-loan straight to MoMo, or lend to other traders.">
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border bg-border text-center">
                {[
                  { k: "Score", v: "742" },
                  { k: "Payout", v: "~5s" },
                  { k: "Pool APY", v: "9–14%" },
                ].map((s) => (
                  <div key={s.k} className="bg-card p-3">
                    <div className="text-base font-bold tabular">{s.v}</div>
                    <div className="text-[11px] text-muted-foreground">{s.k}</div>
                  </div>
                ))}
              </div>
            </FeatureCell>
          </div>
        </section>

        {/* How it works */}
        <section id="how" className="grid scroll-mt-16 border-b border-border lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className={cn("border-b border-border py-14 sm:py-20 lg:border-r lg:border-b-0", G)}>
            <div className="lg:sticky lg:top-28">
              <Eyebrow>How it works</Eyebrow>
              <h2 className="mt-4 text-3xl leading-[1.05] font-bold sm:text-5xl 2xl:text-6xl">Three taps from sale to savings.</h2>
              <p className="mt-5 max-w-md text-muted-foreground sm:text-lg">No card machine and no new habits for your customers. The phone you already carry does the work.</p>
            </div>
          </div>
          <ol className="divide-y divide-border">
            {[
              { icon: Banknote, t: "Enter the amount", s: "Tap the price on the keypad or pick a quick amount. Add an item label if you like." },
              { icon: Smartphone, t: "Customer scans & pays", s: "They scan with their MoMo, M-Pesa, OPay or Wave app, or use the USSD code shown on screen." },
              { icon: Sparkles, t: "Money lands, split for you", s: "Funds arrive in your wallet, and your chosen share sweeps into USDC automatically. A receipt is saved for every sale." },
            ].map(({ icon: Icon, t, s }, i) => (
              <li key={t} className={cn("grid grid-cols-[auto_minmax(0,1fr)] gap-6 py-10 sm:gap-10 sm:py-14", G)}>
                <span className="text-5xl font-bold text-muted-foreground/30 tabular sm:text-7xl">0{i + 1}</span>
                <div className="min-w-0 pt-1 sm:pt-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-primary text-primary-foreground">
                    <Icon className="size-5" />
                  </span>
                  <h3 className="mt-5 text-xl font-semibold sm:text-2xl">{t}</h3>
                  <p className="mt-2 max-w-lg text-muted-foreground">{s}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Inflation shield */}
        <section id="shield" className="scroll-mt-16">
          <SectionHead
            eyebrow="Inflation shield"
            title="See what auto-park could save you."
            text="Pick a market and drag the slider to compare holding only local currency with parking part of your takings in USDC."
          />
          <ShieldDemo />
        </section>

        {/* Markets */}
        <section id="markets" className="scroll-mt-16">
          <SectionHead eyebrow="Markets" title="7 markets. Local money, local rails." text="Local currency, local wallets and USSD codes for each country. Switch markets anytime from the app." />
          <div className="overflow-x-auto border-b border-border">
            <table className="w-full text-sm">
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr className="[&>th]:py-3 [&>th]:font-medium">
                  <th className={cn("text-left", G)}>Country</th>
                  <th className="px-4 text-left">Currency</th>
                  <th className="hidden px-4 text-right sm:table-cell">1 USD =</th>
                  <th className="hidden px-4 text-left md:table-cell">Payment rails</th>
                  <th className="hidden px-4 text-left lg:table-cell">USSD</th>
                  <th className={cn("text-right", G)}>Est. yearly depreciation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {MARKETS.map((m) => (
                  <tr key={m.code} className="hover:bg-card">
                    <td className={cn("py-4", G)}>
                      <span className="flex items-center gap-3">
                        <Flag code={m.code} className="text-xl" />
                        <span className="font-semibold">{m.country}</span>
                      </span>
                    </td>
                    <td className="px-4 whitespace-nowrap">
                      <span className="font-medium">{m.currency}</span> <span className="text-muted-foreground">{m.symbol}</span>
                    </td>
                    <td className="hidden px-4 text-right whitespace-nowrap tabular sm:table-cell">{m.usdRate.toLocaleString()}</td>
                    <td className="hidden px-4 md:table-cell">
                      <span className="flex flex-wrap gap-1.5">
                        {m.providers.map((p) => (
                          <span key={p.id} className="flex items-center gap-1.5 rounded-md border border-border bg-card px-2 py-0.5 text-xs">
                            <ProviderDot color={p.color} className="size-1.5" /> {p.name}
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="hidden px-4 font-mono text-xs text-muted-foreground lg:table-cell">{m.providers[0].ussd}</td>
                    <td className={cn("text-right", G)}>
                      <span className="inline-flex items-center gap-3">
                        <span className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-muted sm:block">
                          <span className="block h-full rounded-full bg-terracotta" style={{ width: `${(m.depreciation / 0.25) * 100}%` }} />
                        </span>
                        <span className="w-10 font-semibold tabular">~{Math.round(m.depreciation * 100)}%</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Demo merchants */}
        <section>
          <SectionHead eyebrow="Try it now" title="Step into a demo stall." text="Pick a merchant and you'll land on a working terminal with sample sales, a USDC vault and investments ready to explore." />
          <div className="grid gap-px border-b border-border bg-border md:grid-cols-3">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  signupPreset(p)
                  navigate("/pos")
                }}
                className={cn("group flex min-w-0 flex-col bg-background py-10 text-left transition-colors hover:bg-card", G, "md:px-8 lg:px-12")}
              >
                <div className="flex items-center justify-between">
                  <Flag code={p.country} className="text-3xl" />
                  <span className="grid size-10 place-items-center rounded-full border border-border transition group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
                    <ArrowUpRight className="size-4" />
                  </span>
                </div>
                <div className="mt-8 text-xl font-semibold sm:text-2xl">{p.title}</div>
                <div className="mt-1 text-muted-foreground">{p.subtitle}</div>
                <div className="mt-6 flex flex-wrap gap-2 text-xs">
                  <span className="rounded-md bg-muted px-2 py-1 text-muted-foreground">{p.category}</span>
                  <span className="rounded-md bg-gold-soft px-2 py-1 font-medium text-gold">{p.autoParkPct}% auto-park</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="grid scroll-mt-16 border-b border-border lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div className={cn("border-b border-border py-14 sm:py-20 lg:border-r lg:border-b-0", G)}>
            <div className="lg:sticky lg:top-28">
              <Eyebrow>FAQ</Eyebrow>
              <h2 className="mt-4 text-3xl leading-[1.05] font-bold sm:text-5xl 2xl:text-6xl">Questions, answered.</h2>
              <p className="mt-5 max-w-md text-muted-foreground sm:text-lg">Everything you need to know about the SikaPay sandbox.</p>
            </div>
          </div>
          <div className="divide-y divide-border">
            {FAQ.map((f, i) => (
              <details key={f.q} className={cn("group", G)} open={i === 0}>
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-lg font-semibold [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" />
                </summary>
                <p className="max-w-2xl pb-6 text-muted-foreground">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* CTA band */}
        <section className="hero-forest relative overflow-hidden">
          <div aria-hidden className="absolute inset-0 bg-[radial-gradient(rgba(251,248,241,0.07)_1px,transparent_1px)] [background-size:24px_24px]" />
          <div className={cn("relative grid gap-8 py-16 sm:py-24 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end", G)}>
            <div>
              <Eyebrow light>Get started</Eyebrow>
              <h2 className="mt-4 max-w-4xl text-4xl leading-[1.02] font-bold sm:text-6xl 2xl:text-7xl">Ready to open your stall?</h2>
              <p className="mt-5 max-w-xl text-[#FBF8F1]/75 sm:text-lg">Set up a sandbox merchant in under a minute. No password, no paperwork, no real money.</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Link to={primaryTo} className="press flex h-12 items-center justify-center gap-2 rounded-xl bg-[#F5B731] px-6 text-sm font-semibold text-[#0A4D3C] hover:bg-[#FFC94D]">
                {primaryLabel} <ArrowRight className="size-4" />
              </Link>
              <a href="#features" className="press flex h-12 items-center justify-center rounded-xl bg-white/10 px-6 text-sm font-semibold ring-1 ring-white/15 hover:bg-white/15">
                Explore features
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer>
        <div className={cn("grid gap-10 py-12 md:grid-cols-[minmax(0,2fr)_repeat(2,minmax(0,1fr))]", G)}>
          <div className="max-w-sm">
            <Logo />
            <p className="mt-3 text-sm text-muted-foreground">A mobile payment terminal for African merchants: mobile money in, dollar savings out.</p>
          </div>
          <div>
            <div className="text-sm font-semibold">Product</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {LINKS.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="hover:text-foreground">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <div className="text-sm font-semibold">App</div>
            <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
              {[
                { to: "/pos", label: "Accept payment" },
                { to: "/treasury", label: "Treasury" },
                { to: "/xstocks", label: "xStocks" },
                { to: "/lending", label: "Borrow & lend" },
                { to: "/activity", label: "Receipts" },
              ].map(({ to, label }) => (
                <li key={to}>
                  <Link to={merchant ? to : "/signup"} className="hover:text-foreground">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className={cn("flex flex-col gap-2 border-t border-border py-5 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between", G)}>
          <span>© {new Date().getFullYear()} SikaPay · Sandbox demo</span>
          <span>Not a licensed financial service. All balances and transactions are simulated.</span>
        </div>
      </footer>
    </div>
  )
}

function FeatureCell({ icon: Icon, n, title, text, children }: { icon: typeof QrIcon; n: string; title: string; text: string; children: React.ReactNode }) {
  return (
    <article className="flex min-w-0 flex-col bg-background px-5 py-10 sm:px-8 lg:px-10 2xl:px-12">
      <div className="flex items-center justify-between">
        <span className="grid size-11 place-items-center rounded-xl bg-gold-soft text-gold">
          <Icon className="size-5" />
        </span>
        <span className="text-sm font-semibold text-muted-foreground tabular">{n}</span>
      </div>
      <h3 className="mt-6 text-xl font-semibold">{title}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{text}</p>
      <div className="mt-auto pt-8">{children}</div>
    </article>
  )
}
