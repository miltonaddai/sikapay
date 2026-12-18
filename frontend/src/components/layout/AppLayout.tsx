import { useEffect } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { Activity, Check, ChevronDown, ChevronsUpDown, Home, Landmark, LineChart, LogOut, Moon, Plus, QrCode, RefreshCcw, Sun, Vault } from "lucide-react"
import { Flag, Logo } from "@/components/brand"
import { useSandbox } from "@/lib/store"
import { MARKETS } from "@/data/markets"
import { PRESETS } from "@/data/assets"
import { cn } from "@/lib/utils"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

const NAV = [
  { to: "/pos", label: "Accept", long: "Accept payment", icon: QrCode },
  { to: "/treasury", label: "Treasury", long: "Treasury", icon: Vault },
  { to: "/xstocks", label: "Invest", long: "xStocks", icon: LineChart },
  { to: "/lending", label: "Borrow", long: "Borrow & lend", icon: Landmark },
  { to: "/activity", label: "Activity", long: "Activity", icon: Activity },
]

function MarketSwitcher({ compact = false }: { compact?: boolean }) {
  const { market, setCountry } = useSandbox()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={`Market: ${market.country} (${market.currency})`}
        className="press flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-2.5 text-sm font-semibold hover:bg-muted"
      >
        <Flag code={market.code} />
        <span className={cn("tabular", compact && "hidden sm:inline")}>{market.currency}</span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64 rounded-xl p-1.5">
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Market & currency</DropdownMenuLabel>
        {MARKETS.map((m) => (
          <DropdownMenuItem key={m.code} onClick={() => setCountry(m.code)} className="gap-2.5 rounded-lg py-2">
            <Flag code={m.code} />
            <span className="flex-1 font-medium">{m.country}</span>
            <span className="text-xs text-muted-foreground tabular">{m.currency}</span>
            {m.code === market.code ? <Check className="size-4 text-success" /> : <span className="size-4" />}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function MerchantMenu({ variant }: { variant: "sidebar" | "avatar" }) {
  const { merchant, provider, market, signupPreset, signOut, resetSandbox } = useSandbox()
  const navigate = useNavigate()
  const initial = (merchant?.businessName ?? "S").slice(0, 1).toUpperCase()
  const avatar = (
    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-gradient-to-br from-gold-bright to-terracotta text-xs font-bold text-white">{initial}</span>
  )
  return (
    <DropdownMenu>
      {variant === "sidebar" ? (
        <DropdownMenuTrigger className="press flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-muted">
          {avatar}
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{merchant?.businessName}</span>
            <span className="block truncate text-xs text-muted-foreground">
              {provider.name} · {market.dial} {merchant?.phone}
            </span>
          </span>
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </DropdownMenuTrigger>
      ) : (
        <DropdownMenuTrigger aria-label="Account menu" className="press rounded-full ring-offset-2 ring-offset-background focus-visible:ring-2 focus-visible:ring-ring">
          {avatar}
        </DropdownMenuTrigger>
      )}
      <DropdownMenuContent align={variant === "sidebar" ? "start" : "end"} side={variant === "sidebar" ? "top" : "bottom"} className="w-72 rounded-xl p-1.5">
        <DropdownMenuLabel>
          <div className="truncate font-semibold">{merchant?.businessName}</div>
          <div className="truncate text-xs font-normal text-muted-foreground">
            {provider.name} · {merchant?.phone}
          </div>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">Switch demo merchant</DropdownMenuLabel>
        {PRESETS.map((p) => (
          <DropdownMenuItem
            key={p.id}
            className="gap-2.5 rounded-lg py-2"
            onClick={() => {
              signupPreset(p)
              navigate("/pos")
            }}
          >
            <Flag code={p.country} />
            <div className="min-w-0 flex-1">
              <div className="truncate font-medium">{p.title}</div>
              <div className="truncate text-xs text-muted-foreground">{p.subtitle}</div>
            </div>
          </DropdownMenuItem>
        ))}
        <DropdownMenuItem className="gap-2.5 rounded-lg py-2" onClick={() => navigate("/signup?new=1")}>
          <Plus className="size-4" /> Create new merchant
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2.5 rounded-lg py-2" onClick={() => navigate("/")}>
          <Home className="size-4" /> SikaPay home
        </DropdownMenuItem>
        <DropdownMenuItem className="gap-2.5 rounded-lg py-2" onClick={resetSandbox}>
          <RefreshCcw className="size-4" /> Reset sandbox balances
        </DropdownMenuItem>
        <DropdownMenuItem
          className="gap-2.5 rounded-lg py-2"
          onClick={() => {
            signOut()
            navigate("/")
          }}
        >
          <LogOut className="size-4" /> Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

export function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggleTheme } = useSandbox()
  return (
    <button
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={cn("press grid size-9 place-items-center rounded-lg border border-border bg-card text-foreground hover:bg-muted", className)}
    >
      {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
    </button>
  )
}

export default function AppLayout() {
  const { pathname } = useLocation()
  const current = NAV.find((n) => pathname.startsWith(n.to))

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [pathname])

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[256px_minmax(0,1fr)]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-border bg-card px-4 py-5 lg:flex">
        <Link to="/" className="px-2">
          <Logo />
        </Link>
        <nav className="mt-8 flex flex-col gap-1" aria-label="Main">
          {NAV.map(({ to, long, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "press flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium",
                  isActive ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              <Icon className="size-[18px]" />
              {long}
            </NavLink>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <div className="rounded-xl border border-dashed border-gold/40 bg-gold-soft/60 p-3 text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-foreground">
              <span className="size-1.5 animate-pulse-dot rounded-full bg-emerald" /> Sandbox mode
            </div>
            <p className="mt-1 text-muted-foreground">Balances are simulated. No real money moves.</p>
          </div>
          <MerchantMenu variant="sidebar" />
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-col">
        {/* Top bar */}
        <header className="sticky top-0 z-40 border-b border-border bg-card/90 backdrop-blur-xl">
          <div className="flex h-14 w-full items-center justify-between gap-3 px-4 sm:h-16 sm:px-6 lg:px-8 2xl:px-10">
            <Link to="/" className="lg:hidden">
              <Logo />
            </Link>
            <div className="hidden min-w-0 lg:block">
              <div className="truncate text-sm font-semibold">{current?.long}</div>
            </div>
            <div className="flex items-center gap-2">
              <MarketSwitcher compact />
              <ThemeToggle />
              <div className="lg:hidden">
                <MerchantMenu variant="avatar" />
              </div>
            </div>
          </div>
        </header>

        <main className="flex w-full flex-1 flex-col pb-[4.5rem] lg:pb-0">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom tab bar */}
      <nav aria-label="Main" className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-border bg-card/95 backdrop-blur-xl lg:hidden">
        <div className="mx-auto grid max-w-lg grid-cols-5 px-1 pt-1.5">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn("flex flex-col items-center gap-1 rounded-lg py-1.5 text-[11px] font-medium", isActive ? "text-foreground" : "text-muted-foreground")
              }
            >
              {({ isActive }) => (
                <>
                  <span className={cn("grid h-7 w-12 place-items-center rounded-full transition-colors", isActive && "bg-primary text-primary-foreground")}>
                    <Icon className="size-[18px]" />
                  </span>
                  {label}
                </>
              )}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}

