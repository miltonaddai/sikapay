import { useMemo, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router-dom"
import { ArrowLeft, ArrowRight, Check, ChevronDown, LineChart, QrCode, ShieldCheck } from "lucide-react"
import { Flag, Logo, ProviderDot } from "@/components/brand"
import { ThemeToggle } from "@/components/layout/AppLayout"
import { RangeSlider } from "@/components/ui-bits"
import { useSandbox } from "@/lib/store"
import { CATEGORIES, MARKETS, formatLocal, marketByCode, type Category, type CountryCode } from "@/data/markets"
import { PRESETS } from "@/data/assets"
import { cn } from "@/lib/utils"

const BENEFITS = [
  { icon: QrCode, t: "Accept any mobile money", s: "MTN MoMo, M-Pesa, OPay, Wave and more from one QR." },
  { icon: ShieldCheck, t: "Save in dollars automatically", s: "Auto-park a share of every sale into USDC." },
  { icon: LineChart, t: "Grow and borrow", s: "Buy xStocks from $1 and borrow against your sales." },
]

export default function SignupPage() {
  const { signup, signupPreset, merchant } = useSandbox()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const isNew = params.get("new") === "1"

  const [businessName, setBusinessName] = useState("")
  const [category, setCategory] = useState<Category>("Market Trader")
  const [country, setCountry] = useState<CountryCode>("GH")
  const [providerId, setProviderId] = useState("mtn-gh")
  const [phone, setPhone] = useState("")
  const [autoPark, setAutoPark] = useState(40)

  const market = marketByCode(country)
  const sample = useMemo(() => market.presets[3], [market])

  const pickCountry = (code: CountryCode) => {
    setCountry(code)
    setProviderId(marketByCode(code).providers[0].id)
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    signup({
      businessName: businessName.trim() || "My Market Stall",
      category,
      country,
      providerId,
      phone: phone.trim() || market.phonePlaceholder,
      autoParkPct: autoPark,
    })
    navigate("/pos")
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      {/* Brand panel (desktop) */}
      <aside className="hero-forest sticky top-0 hidden h-dvh flex-col justify-between overflow-hidden p-10 lg:flex xl:p-14">
        <Link to="/" aria-label="SikaPay home">
          <Logo light />
        </Link>
        <div className="max-w-md">
          <h1 className="text-4xl leading-tight font-bold xl:text-5xl">
            Open your stall in <span className="text-[#F5B731]">30 seconds</span>.
          </h1>
          <p className="mt-4 text-[#FBF8F1]/75">Set up a sandbox merchant and try the full SikaPay terminal. No password, no KYC, and nothing leaves this browser.</p>
          <ul className="mt-10 space-y-5">
            {BENEFITS.map(({ icon: Icon, t, s }) => (
              <li key={t} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-[#F5B731]">
                  <Icon className="size-5" />
                </span>
                <span>
                  <span className="block font-semibold">{t}</span>
                  <span className="block text-sm text-[#FBF8F1]/65">{s}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-center gap-2 text-xs text-[#FBF8F1]/60">
          <span className="size-1.5 animate-pulse-dot rounded-full bg-[#6EE7B7]" /> Sandbox mode · balances are simulated
        </div>
      </aside>

      {/* Form */}
      <div className="flex min-w-0 flex-col">
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-8 lg:mb-6">
          <Link to="/" className="lg:hidden" aria-label="SikaPay home">
            <Logo />
          </Link>
          <Link to={merchant && !isNew ? "/pos" : "/"} className="hidden items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground lg:flex">
            <ArrowLeft className="size-4" /> {merchant && !isNew ? "Back to terminal" : "Back to home"}
          </Link>
          <div className="flex items-center gap-2">
            {merchant && !isNew && (
              <Link to="/pos" className="press rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium hover:bg-muted lg:hidden">
                Terminal
              </Link>
            )}
            <ThemeToggle />
          </div>
        </header>

        <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-12 sm:px-8">
          <div className="animate-rise">
            <h2 className="text-2xl font-bold sm:text-3xl">Create a sandbox merchant</h2>
            <p className="mt-1.5 text-sm text-muted-foreground">Start with a demo merchant, or set up your own business below.</p>

            <section className="mt-6">
              <h3 className="mb-3 text-sm font-semibold">Quick start with a demo</h3>
              <div className="grid gap-2.5 sm:grid-cols-3">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    data-preset={p.id}
                    onClick={() => {
                      signupPreset(p)
                      navigate("/pos")
                    }}
                    className="press lift group flex items-center gap-3 rounded-xl border border-border bg-card p-3.5 text-left sm:flex-col sm:items-start"
                  >
                    <Flag code={p.country} className="text-xl" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold sm:whitespace-normal">{p.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">{p.subtitle}</span>
                    </span>
                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-foreground sm:hidden" />
                  </button>
                ))}
              </div>
            </section>

            <div className="my-7 flex items-center gap-3 text-xs text-muted-foreground">
              <span className="h-px flex-1 bg-border" /> or set up your own <span className="h-px flex-1 bg-border" />
            </div>

            <form onSubmit={submit} className="surface grid gap-5 p-4 sm:p-6">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5">
                  <span className="text-sm font-medium">Business name</span>
                  <input className="field" placeholder="e.g. Akosua's Fresh Fish" value={businessName} onChange={(e) => setBusinessName(e.target.value)} />
                </label>
                <label className="grid gap-1.5">
                  <span className="text-sm font-medium">Country & currency</span>
                  <span className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2">
                      <Flag code={country} />
                    </span>
                    <select className="field cursor-pointer appearance-none pr-9 pl-11" value={country} onChange={(e) => pickCountry(e.target.value as CountryCode)}>
                      {MARKETS.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.country} · {m.currency}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" />
                  </span>
                </label>
              </div>

              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">What do you sell?</legend>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {CATEGORIES.map((c) => (
                    <button
                      type="button"
                      key={c}
                      onClick={() => setCategory(c)}
                      aria-pressed={category === c}
                      className={cn(
                        "press rounded-lg border px-3 py-2.5 text-sm font-medium",
                        category === c ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-muted",
                      )}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">Mobile money provider</legend>
                <div className="flex flex-wrap gap-2">
                  {market.providers.map((p) => (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setProviderId(p.id)}
                      aria-pressed={providerId === p.id}
                      className={cn(
                        "press flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium",
                        providerId === p.id ? "border-gold bg-gold-soft" : "border-border hover:bg-muted",
                      )}
                    >
                      <ProviderDot color={p.color} />
                      {p.name}
                      {providerId === p.id && <Check className="size-3.5 text-gold" />}
                    </button>
                  ))}
                </div>
              </fieldset>

              <label className="grid gap-1.5">
                <span className="text-sm font-medium">Mobile money number</span>
                <span className="relative">
                  <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-sm font-medium text-muted-foreground tabular">{market.dial}</span>
                  <input className="field pl-16 tabular" inputMode="tel" autoComplete="tel-national" placeholder={market.phonePlaceholder} value={phone} onChange={(e) => setPhone(e.target.value)} />
                </span>
              </label>

              <div className="rounded-xl bg-muted p-4">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">Auto-park into USDC</span>
                  <span className="rounded-md bg-card px-2.5 py-0.5 text-sm font-bold text-gold tabular">{autoPark}%</span>
                </div>
                <RangeSlider value={autoPark} min={0} max={100} onChange={setAutoPark} ariaLabel="Auto-park percentage" />
                <p className="mt-3 text-xs text-muted-foreground">
                  A {formatLocal(sample, market)} sale parks <b className="font-semibold text-foreground tabular">${((sample / market.usdRate) * (autoPark / 100)).toFixed(2)}</b> in USDC. You can change this anytime.
                </p>
              </div>

              <button type="submit" className="press flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-sm font-semibold text-primary-foreground shadow-sm">
                Open sandbox terminal <ArrowRight className="size-4" />
              </button>
              <p className="-mt-2 text-center text-xs text-muted-foreground">Sandbox mode · no real money moves · balances are simulated</p>
            </form>
          </div>
        </main>
      </div>
    </div>
  )
}
