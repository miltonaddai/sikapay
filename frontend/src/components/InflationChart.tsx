import { useEffect, useId, useRef, useState } from "react"

/**
 * Purchasing power over 12 months: local currency only vs. a share auto-parked in USDC.
 * Drawn in real pixels (viewBox = measured width) so it fills any panel width at a fixed
 * height with crisp 12px labels, instead of scaling up like an image.
 */
export function InflationChart({ depreciation, parkPct, currency, height = 240 }: { depreciation: number; parkPct: number; currency: string; height?: number }) {
  const gid = useId().replace(/:/g, "")
  const wrap = useRef<HTMLDivElement>(null)
  const [w, setW] = useState(420)
  useEffect(() => {
    const el = wrap.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(240, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const h = height
  const padL = 34
  const padR = 8
  const padB = 26
  const padT = 10
  const months = 12
  const local: number[] = []
  const mixed: number[] = []
  for (let m = 0; m <= months; m++) {
    const decay = Math.pow(1 - depreciation, m / 12)
    local.push(100 * decay)
    mixed.push(100 * ((1 - parkPct / 100) * decay + (parkPct / 100) * 1.0))
  }
  const minY = Math.floor((Math.min(...local) - 3) / 5) * 5
  const maxY = 102
  const x = (i: number) => padL + (i / months) * (w - padL - padR)
  const y = (v: number) => padT + (1 - (v - minY) / (maxY - minY)) * (h - padT - padB)
  const curve = (arr: number[]) => {
    let d = `M ${x(0)} ${y(arr[0])}`
    for (let i = 1; i < arr.length; i++) {
      const cx = (x(i - 1) + x(i)) / 2
      d += ` C ${cx} ${y(arr[i - 1])}, ${cx} ${y(arr[i])}, ${x(i)} ${y(arr[i])}`
    }
    return d
  }
  const area = `${curve(mixed)} L ${x(months)} ${h - padB} L ${x(0)} ${h - padB} Z`
  const gridVals = [minY, Math.round((minY + 100) / 2), 100]
  const ticks = w > 520 ? [0, 2, 4, 6, 8, 10, 12] : [0, 3, 6, 9, 12]

  return (
    <div ref={wrap} className="min-w-0">
      <div className="mb-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs">
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full bg-success" />
          <span className="text-muted-foreground">With {parkPct}% in USDC</span>
          <b className="tabular">{mixed[months].toFixed(1)}</b>
        </span>
        <span className="flex items-center gap-2">
          <span className="h-0.5 w-5 rounded-full border-t-2 border-dashed border-terracotta" />
          <span className="text-muted-foreground">{currency} only</span>
          <b className="tabular">{local[months].toFixed(1)}</b>
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        width="100%"
        height={h}
        className="block"
        role="img"
        aria-label={`Purchasing power after 12 months: ${mixed[months].toFixed(1)} with auto-park vs ${local[months].toFixed(1)} holding only ${currency}`}
      >
        <defs>
          <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--success)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--success)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {gridVals.map((v) => (
          <g key={v}>
            <line x1={padL} x2={w - padR} y1={y(v)} y2={y(v)} stroke="var(--border)" strokeWidth="1" />
            <text x={padL - 8} y={y(v) + 4} fontSize="12" textAnchor="end" fill="var(--muted-foreground)">
              {v}
            </text>
          </g>
        ))}
        {ticks.map((i) => (
          <text key={i} x={x(i)} y={h - 6} fontSize="12" textAnchor={i === 0 ? "start" : i === 12 ? "end" : "middle"} fill="var(--muted-foreground)">
            {i === 0 ? "Today" : `${i} mo`}
          </text>
        ))}
        <path d={area} fill={`url(#${gid})`} />
        <path d={curve(local)} fill="none" stroke="var(--terracotta)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="5 6" />
        <path d={curve(mixed)} fill="none" stroke="var(--success)" strokeWidth="3" strokeLinecap="round" pathLength={1200} className="animate-draw" />
        <circle cx={x(months)} cy={y(local[months])} r="4.5" fill="var(--terracotta)" stroke="var(--card)" strokeWidth="2" />
        <circle cx={x(months)} cy={y(mixed[months])} r="4.5" fill="var(--success)" stroke="var(--card)" strokeWidth="2" />
      </svg>
    </div>
  )
}
