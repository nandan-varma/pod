import { Link } from "@tanstack/react-router"
import { EpisodeArt } from "@/components/episode-art"
import type { ShowSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

interface ShowCardProps {
  show: ShowSummary
  className?: string
  priority?: boolean
}

export function ShowCard({ show, className, priority = false }: ShowCardProps) {
  return (
    <Link
      to="/shows/$slug"
      params={{ slug: show.slug }}
      className={cn("group block rounded-2xl outline-none", className)}
    >
      <div className="relative overflow-hidden rounded-2xl shadow-md ring-1 ring-black/5 transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl group-focus-visible:ring-2 group-focus-visible:ring-ring">
        <EpisodeArt
          src={show.artworkUrl}
          alt={`${show.title} cover`}
          priority={priority}
          className="w-full transition-transform duration-500 group-hover:scale-[1.04]"
        />
        {show.featured && (
          <span className="absolute left-3 top-3 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider text-foreground shadow-sm backdrop-blur">
            Featured
          </span>
        )}
      </div>
      <div className="mt-3 space-y-1">
        <h3 className="line-clamp-1 font-semibold leading-snug group-hover:underline">
          {show.title}
        </h3>
        <p className="line-clamp-1 text-sm text-muted-foreground">{show.author}</p>
        <p className="text-xs text-muted-foreground">
          {show.categories.map((category) => category.name).join(" · ")}
          {show.episodeCount > 0 && ` · ${show.episodeCount} episodes`}
        </p>
      </div>
    </Link>
  )
}
