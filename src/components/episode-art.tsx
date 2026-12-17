import { AudioLines } from "lucide-react"
import { useState } from "react"
import { cn } from "@/lib/utils"

interface EpisodeArtProps {
  src: string | null | undefined
  alt: string
  className?: string
  priority?: boolean
}

/** Square cover art with lazy loading, fixed intrinsic size and a graceful fallback. */
export function EpisodeArt({ src, alt, className, priority = false }: EpisodeArtProps) {
  const [failed, setFailed] = useState(false)
  const base = "aspect-square shrink-0 overflow-hidden bg-muted"

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          base,
          "grid place-items-center bg-gradient-to-br from-primary/25 via-brand/20 to-accent",
          className,
        )}
      >
        <AudioLines className="size-1/3 max-h-10 max-w-10 text-primary/70" aria-hidden="true" />
      </div>
    )
  }

  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: onError only swaps in the fallback artwork
    <img
      src={src}
      alt={alt}
      width={512}
      height={512}
      loading={priority ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : "auto"}
      onError={() => setFailed(true)}
      className={cn(base, "object-cover", className)}
    />
  )
}
