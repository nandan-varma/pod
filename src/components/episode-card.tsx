import { Link } from "@tanstack/react-router"
import { CalendarDays, Clock3 } from "lucide-react"
import { EpisodeArt } from "@/components/episode-art"
import { PlayButton } from "@/components/play-button"
import { QueueButton } from "@/components/queue-button"
import { formatDateShort, formatDuration, formatRelativeDate } from "@/lib/format"
import type { ContinueItem, EpisodeSummary } from "@/lib/types"
import { cn } from "@/lib/utils"

/** Horizontal list row used on show pages, search-style lists and "More from this show". */
export function EpisodeRow({
  episode,
  index,
  hideShowName = false,
  className,
}: {
  episode: EpisodeSummary
  index?: number
  hideShowName?: boolean
  className?: string
}) {
  return (
    <article
      className={cn(
        "group flex items-start gap-3 rounded-2xl p-3 transition-colors hover:bg-surface sm:gap-4",
        className,
      )}
    >
      {typeof index === "number" && (
        <span className="hidden w-6 shrink-0 pt-3 text-right text-sm font-medium tabular-nums text-muted-foreground sm:block">
          {index + 1}
        </span>
      )}
      <Link
        to="/episodes/$slug"
        params={{ slug: episode.slug }}
        className="shrink-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={-1}
        aria-hidden="true"
      >
        <EpisodeArt
          src={episode.artworkUrl}
          alt=""
          className="size-16 rounded-xl shadow-sm sm:size-20"
        />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link
              to="/episodes/$slug"
              params={{ slug: episode.slug }}
              className="line-clamp-2 font-semibold leading-snug hover:underline"
            >
              {episode.title}
            </Link>
            {!hideShowName && (
              <Link
                to="/shows/$slug"
                params={{ slug: episode.showSlug }}
                className="mt-0.5 block truncate text-sm text-muted-foreground hover:text-foreground hover:underline"
              >
                {episode.showTitle}
              </Link>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <QueueButton episode={episode} className="hidden sm:inline-flex" />
            <PlayButton episode={episode} size="sm" />
          </div>
        </div>
        {episode.description && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-muted-foreground">
            {episode.description}
          </p>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="size-3.5" aria-hidden="true" />
            {formatDateShort(episode.publishedAt)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock3 className="size-3.5" aria-hidden="true" />
            {formatDuration(episode.durationSeconds)}
          </span>
          {episode.audioKind === "r2" && (
            <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-foreground">
              Hosted on Pod
            </span>
          )}
        </div>
      </div>
    </article>
  )
}

/** Vertical card for grids ("Fresh episodes"). */
export function EpisodeTile({
  episode,
  className,
}: {
  episode: EpisodeSummary
  className?: string
}) {
  return (
    <article className={cn("group flex flex-col", className)}>
      <div className="relative">
        <Link
          to="/episodes/$slug"
          params={{ slug: episode.slug }}
          className="block overflow-hidden rounded-2xl shadow-md ring-1 ring-black/5 transition-all duration-300 group-hover:-translate-y-1 group-hover:shadow-xl focus-visible:ring-2 focus-visible:ring-ring"
        >
          <EpisodeArt
            src={episode.artworkUrl}
            alt={`${episode.showTitle} cover`}
            className="w-full transition-transform duration-500 group-hover:scale-[1.04]"
          />
        </Link>
        <PlayButton episode={episode} size="md" className="absolute bottom-3 right-3" />
        <div className="absolute left-3 top-3">
          <QueueButton
            episode={episode}
            className="bg-background/85 shadow-sm backdrop-blur hover:bg-background"
          />
        </div>
      </div>
      <div className="mt-3 min-w-0 flex-1 space-y-1">
        <Link
          to="/episodes/$slug"
          params={{ slug: episode.slug }}
          className="line-clamp-2 font-semibold leading-snug hover:underline"
        >
          {episode.title}
        </Link>
        <Link
          to="/shows/$slug"
          params={{ slug: episode.showSlug }}
          className="block truncate text-sm text-muted-foreground hover:text-foreground hover:underline"
        >
          {episode.showTitle}
        </Link>
      </div>
      <p className="mt-1.5 text-xs text-muted-foreground">
        {formatRelativeDate(episode.publishedAt)} · {formatDuration(episode.durationSeconds)}
      </p>
    </article>
  )
}

/** Wide progress card used in the "Continue listening" row. */
export function ContinueCard({ item, className }: { item: ContinueItem; className?: string }) {
  const total = item.durationSeconds || 0
  const percent = total > 0 ? Math.min(100, Math.round((item.positionSeconds / total) * 100)) : 0
  const remaining = Math.max(total - Math.floor(item.positionSeconds), 0)
  return (
    <article
      className={cn(
        "group relative flex w-[290px] shrink-0 snap-start items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md sm:w-[340px]",
        className,
      )}
    >
      <Link
        to="/episodes/$slug"
        params={{ slug: item.slug }}
        className="shrink-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
        tabIndex={-1}
        aria-hidden="true"
      >
        <EpisodeArt src={item.artworkUrl} alt="" className="size-16 rounded-xl shadow-sm" />
      </Link>
      <div className="min-w-0 flex-1">
        <Link
          to="/episodes/$slug"
          params={{ slug: item.slug }}
          className="line-clamp-1 text-sm font-semibold hover:underline"
        >
          {item.title}
        </Link>
        <p className="truncate text-xs text-muted-foreground">{item.showTitle}</p>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-1 text-[11px] tabular-nums text-muted-foreground">
          {formatDuration(remaining)} left · {percent}%
        </p>
      </div>
      <PlayButton episode={item} size="sm" />
    </article>
  )
}
