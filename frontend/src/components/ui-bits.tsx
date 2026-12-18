import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react"
import { cn } from "@/lib/utils"

type Tone = "neutral" | "gold" | "mint" | "terra" | "forest"

export function Pill({ children, className, tone = "neutral" }: { children: ReactNode; className?: string; tone?: Tone }) {
  const tones: Record<Tone, string> = {
    neutral: "bg-muted text-muted-foreground",
    gold: "bg-gold-soft text-gold",
    mint: "bg-mint-soft text-success",
    terra: "bg-terracotta-soft text-terracotta",
    forest: "bg-primary text-primary-foreground",
  }
  return <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap", tones[tone], className)}>{children}</span>
}

/** Horizontal padding shared by every full-width band so edges line up. */
export const GUTTER = "px-4 sm:px-6 lg:px-8 2xl:px-10"

export function PageHeader({ title, description, action }: { title: string; description?: string; action?: ReactNode }) {
  return (
    <div className={cn("flex flex-col gap-3 border-b border-border py-5 sm:flex-row sm:items-center sm:justify-between lg:py-6", GUTTER)}>
      <div className="min-w-0">
        <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  )
}

export interface Kpi {
  label: string
  value: ReactNode
  sub?: ReactNode
  accent?: boolean
}

const KPI_COLS: Record<number, string> = { 2: "lg:grid-cols-2", 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }

/** Edge-to-edge strip of key figures separated by hairlines. */
export function KpiStrip({ items }: { items: Kpi[] }) {
  const odd = items.length % 2 === 1
  return (
    <div className={cn("grid grid-cols-2 gap-px border-b border-border bg-border", KPI_COLS[items.length])}>
      {items.map((k, i) => (
        <div
          key={k.label}
          className={cn(
            "min-w-0 py-4 lg:py-5",
            GUTTER,
            k.accent ? "hero-forest" : "bg-card",
            odd && i === 0 && "col-span-2 lg:col-span-1",
          )}
        >
          <div className={cn("truncate text-xs font-medium sm:text-sm", k.accent ? "text-[#FBF8F1]/70" : "text-muted-foreground")}>{k.label}</div>
          <div className="mt-1 truncate text-xl font-bold tabular sm:text-2xl 2xl:text-[1.75rem]">{k.value}</div>
          {k.sub && <div className={cn("mt-0.5 truncate text-xs", k.accent ? "text-[#FBF8F1]/65" : "text-muted-foreground")}>{k.sub}</div>}
        </div>
      ))}
    </div>
  )
}

/** A full-bleed panel inside a hairline grid (parent: `grid gap-px bg-border`). */
export function Panel({ children, className, title, description, action, bodyClassName }: { children: ReactNode; className?: string; title?: string; description?: string; action?: ReactNode; bodyClassName?: string }) {
  return (
    <section className={cn("flex min-w-0 flex-col bg-card", className)}>
      {title && (
        <div className={cn("flex flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b border-border py-4", GUTTER)}>
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cn("flex-1 py-5", GUTTER, bodyClassName)}>{children}</div>
    </section>
  )
}

export function SectionTitle({ title, description, action, className }: { title: string; description?: string; action?: ReactNode; className?: string; eyebrow?: string }) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2", className)}>
      <div className="min-w-0">
        <h2 className="text-base font-semibold sm:text-lg">{title}</h2>
        {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  )
}

export function StatCard({
  label,
  value,
  sub,
  icon,
  tone = "default",
  className,
}: {
  label: string
  value: ReactNode
  sub?: ReactNode
  icon?: ReactNode
  tone?: "default" | "hero"
  className?: string
}) {
  const hero = tone === "hero"
  return (
    <div className={cn("relative min-w-0 overflow-hidden p-4 sm:p-5", hero ? "hero-forest rounded-[1.25rem]" : "surface", className)}>
      <div className="flex items-start justify-between gap-3">
        <div className={cn("text-xs font-medium sm:text-sm", hero ? "text-[#FBF8F1]/70" : "text-muted-foreground")}>{label}</div>
        {icon && <div className={cn("grid size-8 shrink-0 place-items-center rounded-lg", hero ? "bg-white/10 text-[#F5B731]" : "bg-muted text-foreground")}>{icon}</div>}
      </div>
      <div className="mt-1.5 truncate text-xl font-bold tabular sm:text-2xl">{value}</div>
      {sub && <div className={cn("mt-0.5 truncate text-xs", hero ? "text-[#FBF8F1]/70" : "text-muted-foreground")}>{sub}</div>}
    </div>
  )
}

export function Segmented<T extends string>({
  value,
  onChange,
  options,
  className,
  size = "md",
}: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: ReactNode }[]
  className?: string
  size?: "sm" | "md"
}) {
  return (
    <div role="tablist" className={cn("inline-flex rounded-xl bg-muted p-1", className)}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn(
            "press flex-1 rounded-lg font-semibold whitespace-nowrap",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-4 py-2 text-sm",
            value === o.value ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Animated number that eases toward its target. */
export function useAnimatedNumber(value: number, duration = 700) {
  const [display, setDisplay] = useState(value)
  const fromRef = useRef(value)
  useEffect(() => {
    const from = fromRef.current
    const start = performance.now()
    let raf = 0
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setDisplay(from + (value - from) * eased)
      if (t < 1) raf = requestAnimationFrame(tick)
      else fromRef.current = value
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      fromRef.current = value
    }
  }, [value, duration])
  return display
}

export function useMediaQuery(query: string) {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query)
      mql.addEventListener("change", cb)
      return () => mql.removeEventListener("change", cb)
    },
    () => window.matchMedia(query).matches,
    () => false,
  )
}

export function RangeSlider({
  value,
  min,
  max,
  step = 1,
  onChange,
  ariaLabel,
}: {
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  ariaLabel: string
}) {
  const fill = max === min ? 0 : ((value - min) / (max - min)) * 100
  return (
    <input
      type="range"
      className="sika-range"
      aria-label={ariaLabel}
      min={min}
      max={max}
      step={step}
      value={value}
      style={{ ["--fill" as string]: `${fill}%` }}
      onChange={(e) => onChange(Number(e.target.value))}
    />
  )
}

/** Small curved sparkline. */
export function Sparkline({ data, color, className, fill = true }: { data: number[]; color: string; className?: string; fill?: boolean }) {
  const w = 160
  const h = 48
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 6 - ((v - min) / span) * (h - 12)] as const)
  let d = `M ${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1]
    const [x1, y1] = pts[i]
    const cx = (x0 + x1) / 2
    d += ` C ${cx} ${y0}, ${cx} ${y1}, ${x1} ${y1}`
  }
  const id = "spark-" + color.replace(/[^a-z0-9]/gi, "") + "-" + Math.round(data[0] * 100)
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={cn("h-12 w-full", className)} preserveAspectRatio="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.25" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {fill && <path d={`${d} L ${w} ${h} L 0 ${h} Z`} fill={`url(#${id})`} />}
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

export function Toast({ message, onDone }: { message: string | null; onDone: () => void }) {
  useEffect(() => {
    if (!message) return
    const t = setTimeout(onDone, 2800)
    return () => clearTimeout(t)
  }, [message, onDone])
  if (!message) return null
  return (
    <div
      role="status"
      className="animate-rise fixed inset-x-4 bottom-24 z-[80] mx-auto w-fit max-w-[calc(100vw-2rem)] rounded-xl bg-foreground px-4 py-3 text-center text-sm font-medium text-background shadow-xl lg:bottom-8"
    >
      {message}
    </div>
  )
}
