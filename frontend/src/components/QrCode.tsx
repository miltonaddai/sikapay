import { useMemo } from "react"
import QR from "qrcode"

/**
 * Real, scannable SVG QR code. Modules stay square (only the three finder
 * "eyes" are rounded) so phone cameras decode it reliably, and level H error
 * correction keeps it readable with the small centre logo on top.
 */
export function QrCode({ value, className, fg = "#0A4D3C" }: { value: string; className?: string; fg?: string }) {
  const { path, eyes, size } = useMemo(() => {
    const qr = QR.create(value, { errorCorrectionLevel: "H" })
    const n = qr.modules.size
    const data = qr.modules.data
    const quiet = 3
    const inEye = (r: number, c: number) => (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7)
    let d = ""
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (!data[r * n + c] || inEye(r, c)) continue
        d += `M${c + quiet} ${r + quiet}h1v1h-1z`
      }
    }
    const eyes = [
      [quiet, quiet],
      [n - 7 + quiet, quiet],
      [quiet, n - 7 + quiet],
    ]
    return { path: d, eyes, size: n + quiet * 2 }
  }, [value])

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} shapeRendering="crispEdges" role="img" aria-label="Payment QR code">
      <rect width={size} height={size} fill="#FFFFFF" />
      <path d={path} fill={fg} />
      {eyes.map(([x, y]) => (
        <g key={`${x}-${y}`} shapeRendering="geometricPrecision">
          <rect x={x} y={y} width={7} height={7} rx={1.8} fill={fg} />
          <rect x={x + 1} y={y + 1} width={5} height={5} rx={1.2} fill="#FFFFFF" />
          <rect x={x + 2} y={y + 2} width={3} height={3} rx={0.8} fill="#D99B26" />
        </g>
      ))}
    </svg>
  )
}
