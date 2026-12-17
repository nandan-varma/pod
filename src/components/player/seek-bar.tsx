import type { CSSProperties } from "react"
import { formatDuration } from "@/lib/format"
import { clamp } from "@/lib/player-utils"
import { cn } from "@/lib/utils"

interface SeekBarProps {
  value: number
  max: number
  buffered?: number
  onSeek: (seconds: number) => void
  ariaLabel: string
  className?: string
  size?: "sm" | "lg"
  showThumb?: boolean
}

/** Range input styled with a played / buffered / remaining track. */
export function SeekBar({
  value,
  max,
  buffered = 0,
  onSeek,
  ariaLabel,
  className,
  size = "sm",
  showThumb = true,
}: SeekBarProps) {
  const safeMax = max > 0 ? max : 0
  const safeValue = clamp(value, 0, safeMax || 0)
  const playedPercent = safeMax > 0 ? (safeValue / safeMax) * 100 : 0
  const bufferedPercent =
    safeMax > 0 ? (clamp(Math.max(buffered, safeValue), 0, safeMax) / safeMax) * 100 : 0
  const trackBackground = `linear-gradient(to right, var(--color-brand) 0%, var(--color-brand) ${playedPercent}%, color-mix(in oklab, var(--color-foreground) 24%, transparent) ${playedPercent}%, color-mix(in oklab, var(--color-foreground) 24%, transparent) ${bufferedPercent}%, var(--color-muted) ${bufferedPercent}%, var(--color-muted) 100%)`
  const style = {
    "--track-bg": trackBackground,
    "--track-h": size === "lg" ? "6px" : "4px",
    "--thumb-size": size === "lg" ? "16px" : "12px",
  } as CSSProperties

  return (
    <input
      type="range"
      className={cn(
        "range-slider block w-full touch-none",
        size === "lg" ? "h-6" : "h-4",
        !showThumb && "[&::-webkit-slider-thumb]:opacity-0 [&::-moz-range-thumb]:opacity-0",
        className,
      )}
      min={0}
      max={safeMax || 1}
      step={1}
      value={safeValue}
      disabled={safeMax <= 0}
      aria-label={ariaLabel}
      aria-valuetext={`${formatDuration(safeValue)} of ${formatDuration(safeMax)}`}
      style={style}
      onChange={(event) => {
        if (safeMax > 0) onSeek(Number(event.target.value))
      }}
    />
  )
}
