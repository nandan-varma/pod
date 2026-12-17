import { Loader2, Pause, Play } from "lucide-react"
import type { MouseEvent } from "react"
import { usePlayer } from "@/components/player/player-context"
import type { EpisodeSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

interface PlayButtonProps {
  episode: EpisodeSummary
  size?: "sm" | "md" | "lg" | "xl"
  className?: string
  tone?: "brand" | "primary" | "overlay"
}

const SIZES = {
  sm: "size-9 [&_svg]:size-4",
  md: "size-11 [&_svg]:size-5",
  lg: "size-14 [&_svg]:size-6",
  xl: "size-16 [&_svg]:size-7",
} as const

const TONES = {
  brand: "bg-brand text-brand-foreground shadow-lg shadow-brand/25 hover:brightness-110",
  primary: "bg-primary text-primary-foreground shadow-md hover:bg-primary/90",
  overlay: "bg-background/90 text-foreground shadow-lg backdrop-blur hover:bg-background",
} as const

export function PlayButton({ episode, size = "md", className, tone = "brand" }: PlayButtonProps) {
  const { current, isPlaying, loading, playEpisode } = usePlayer()
  const active = current?.id === episode.id
  const playing = active && isPlaying
  const isLoading = active && loading && isPlaying

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault()
    event.stopPropagation()
    playEpisode(episode)
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={playing ? `Pause ${episode.title}` : `Play ${episode.title}`}
      className={cn(
        "inline-grid shrink-0 place-items-center rounded-full transition-all duration-200 active:scale-95",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring",
        SIZES[size],
        TONES[tone],
        className,
      )}
    >
      {isLoading ? (
        <Loader2 className="animate-spin" aria-hidden="true" />
      ) : playing ? (
        <Pause className="fill-current" aria-hidden="true" />
      ) : (
        <Play className="translate-x-[1px] fill-current" aria-hidden="true" />
      )}
    </button>
  )
}
