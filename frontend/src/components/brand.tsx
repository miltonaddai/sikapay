import type { CountryCode } from "@/data/markets"
import { cn } from "@/lib/utils"

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={cn("size-8 shrink-0", className)} aria-hidden>
      <rect width="32" height="32" rx="9" fill="#0A4D3C" />
      <circle cx="25" cy="7" r="2.2" fill="#10B981" />
      <text x="15.5" y="22.5" textAnchor="middle" fontSize="18" fontWeight="800" fill="#F5B731" fontFamily="'Plus Jakarta Sans Variable', system-ui, sans-serif">
        S
      </text>
    </svg>
  )
}

export function Logo({ light = false, className }: { light?: boolean; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <LogoMark />
      <span className={cn("text-[1.05rem] font-bold tracking-tight", light ? "text-[#FBF8F1]" : "text-foreground")}>
        Sika<span className={light ? "text-[#F5B731]" : "text-gold"}>Pay</span>
      </span>
    </span>
  )
}

/** Simple SVG flags (emoji flags don't render on Windows). */
export function Flag({ code, className }: { code: CountryCode; className?: string }) {
  const common = { viewBox: "0 0 30 20", className: cn("h-[1em] w-[1.5em] shrink-0 overflow-hidden rounded-[3px] ring-1 ring-black/10", className), "aria-hidden": true }
  switch (code) {
    case "GH":
      return (
        <svg {...common}>
          <rect width="30" height="20" fill="#006B3F" />
          <rect width="30" height="13.33" fill="#FCD116" />
          <rect width="30" height="6.67" fill="#CE1126" />
          <path d="M15 7.2l.9 2.6h2.7l-2.2 1.6.8 2.6-2.2-1.6-2.2 1.6.8-2.6-2.2-1.6h2.7z" fill="#000" />
        </svg>
      )
    case "KE":
      return (
        <svg {...common}>
          <rect width="30" height="20" fill="#006600" />
          <rect width="30" height="13.6" fill="#fff" />
          <rect width="30" height="12" y="0.8" fill="#BB0000" />
          <rect width="30" height="6.4" fill="#fff" />
          <rect width="30" height="5.6" fill="#000" />
          <ellipse cx="15" cy="10" rx="2.6" ry="5" fill="#BB0000" stroke="#000" strokeWidth=".6" />
        </svg>
      )
    case "NG":
      return (
        <svg {...common}>
          <rect width="30" height="20" fill="#008751" />
          <rect x="10" width="10" height="20" fill="#fff" />
        </svg>
      )
    case "SN":
      return (
        <svg {...common}>
          <rect width="10" height="20" fill="#00853F" />
          <rect x="10" width="10" height="20" fill="#FDEF42" />
          <rect x="20" width="10" height="20" fill="#E31B23" />
          <path d="M15 7.2l.9 2.6h2.7l-2.2 1.6.8 2.6-2.2-1.6-2.2 1.6.8-2.6-2.2-1.6h2.7z" fill="#00853F" />
        </svg>
      )
    case "CI":
      return (
        <svg {...common}>
          <rect width="10" height="20" fill="#F77F00" />
          <rect x="10" width="10" height="20" fill="#fff" />
          <rect x="20" width="10" height="20" fill="#009E60" />
        </svg>
      )
    case "ZA":
      return (
        <svg {...common}>
          <rect width="30" height="10" fill="#E03C31" />
          <rect y="10" width="30" height="10" fill="#001489" />
          <path d="M0 0l12 10L0 20" fill="#fff" />
          <path d="M0 2.5l9 7.5-9 7.5z" fill="#FFB81C" />
          <path d="M0 4l7.2 6L0 16z" fill="#000" />
          <path d="M11 7.4H30v5.2H11L0 22v-4l8.5-8L0 2V-2z" fill="#fff" />
          <path d="M12.2 8.4H30v3.2H12.2L0 21V19l10-9L0 1V-1z" fill="#007749" />
        </svg>
      )
    case "UG":
      return (
        <svg {...common}>
          {["#000", "#FCDC04", "#D90000", "#000", "#FCDC04", "#D90000"].map((c, i) => (
            <rect key={i} y={(i * 20) / 6} width="30" height={20 / 6 + 0.05} fill={c} />
          ))}
          <circle cx="15" cy="10" r="3.4" fill="#fff" />
        </svg>
      )
  }
}

export function ProviderDot({ color, className }: { color: string; className?: string }) {
  return <span className={cn("inline-block size-2 shrink-0 rounded-full", className)} style={{ background: color }} />
}
