import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router"
import {
  AlertCircle,
  CalendarDays,
  Check,
  Clock3,
  Heart,
  Link2,
  Loader2,
  Pause,
  Play,
  Share2,
} from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { EpisodeArt } from "@/components/episode-art"
import { EpisodeRow } from "@/components/episode-card"
import { PageError, PageSkeleton } from "@/components/page-states"
import { usePlayer } from "@/components/player/player-context"
import { QueueButton } from "@/components/queue-button"
import { useViewer } from "@/components/session-context"
import { Button } from "@/components/ui/button"
import { formatDateLong, formatDuration } from "@/lib/format"
import { writeLocalProgress } from "@/lib/player-utils"
import { absoluteUrl, SITE_NAME, truncate } from "@/lib/site"
import { getEpisodePageFn, toggleFavoriteFn } from "@/server/functions"

export const Route = createFileRoute("/episodes/$slug")({
  loader: async ({ params }) => {
    const data = await getEpisodePageFn({ data: { slug: params.slug } })
    if (!data) throw notFound()
    return data
  },
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { episode, show, origin } = loaderData
    const description = truncate(
      episode.description || `Listen to ${episode.title} from ${show.title} on ${SITE_NAME}.`,
      180,
    )
    const image = absoluteUrl(episode.artworkUrl ?? show.artworkUrl, origin)
    const title = `${episode.title} · ${show.title} · ${SITE_NAME}`
    const url = `${origin}/episodes/${episode.slug}`
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "PodcastEpisode",
      name: episode.title,
      description: truncate(episode.description, 400),
      url,
      datePublished: episode.publishedAt,
      timeRequired: `PT${episode.durationSeconds}S`,
      partOfSeries: {
        "@type": "PodcastSeries",
        name: show.title,
        url: `${origin}/shows/${show.slug}`,
      },
      associatedMedia: {
        "@type": "MediaObject",
        contentUrl: absoluteUrl(episode.audioUrl, origin),
        encodingFormat: episode.audioKind === "external" ? "audio/mpeg" : undefined,
      },
      ...(image ? { image } : {}),
    }
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: `${episode.title} · ${show.title}` },
        { property: "og:description", content: description },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "article:published_time", content: episode.publishedAt },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:card", content: "summary_large_image" },
              { name: "twitter:title", content: `${episode.title} · ${show.title}` },
              { name: "twitter:description", content: description },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    }
  },
  component: EpisodePage,
})

function EpisodePage() {
  const { episode, show, moreFromShow, isFavorite, progress } = Route.useLoaderData()
  const viewer = useViewer()
  const router = useRouter()
  const { current, isPlaying, loading, playEpisode, error: playerError } = usePlayer()
  const [favorited, setFavorited] = useState(isFavorite)
  const [favoritePending, setFavoritePending] = useState(false)
  const [copied, setCopied] = useState(false)

  const active = current?.id === episode.id
  const playing = active && isPlaying

  useEffect(() => {
    setFavorited(isFavorite)
  }, [isFavorite])

  // Seed the local resume cache from SSR progress so the player can seek instantly.
  useEffect(() => {
    if (progress && !progress.completed) {
      writeLocalProgress(episode.id, {
        positionSeconds: progress.positionSeconds,
        durationSeconds: episode.durationSeconds,
        completed: progress.completed,
        updatedAt: Date.now(),
      })
    }
  }, [episode.id, episode.durationSeconds, progress])

  const toggleFavorite = async () => {
    if (!viewer) {
      toast.message("Sign in to save favorites", {
        description: "Favorites, progress and Up Next sync across your devices.",
      })
      return
    }
    setFavoritePending(true)
    const optimistic = !favorited
    setFavorited(optimistic)
    try {
      const result = await toggleFavoriteFn({ data: { episodeId: episode.id } })
      setFavorited(result.favorited)
      toast.success(result.favorited ? "Saved to favorites" : "Removed from favorites", {
        description: episode.title,
      })
      void router.invalidate()
    } catch {
      setFavorited(!optimistic)
      toast.error("Couldn't update favorites. Please try again.")
    } finally {
      setFavoritePending(false)
    }
  }

  const share = async () => {
    const url = `${window.location.origin}/episodes/${episode.slug}`
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: episode.title,
          text: `${episode.title} · ${show.title}`,
          url,
        })
        return
      } catch {
        // user dismissed the share sheet
      }
    }
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success("Link copied", { description: url })
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error("Couldn't copy the link. Copy it from the address bar instead.")
    }
  }

  const seenParagraphs = new Map<string, number>()
  const descriptionParagraphs = episode.description
    .split(/\n+/)
    .filter((line) => line.trim().length > 0)
    .map((text) => {
      const occurrence = (seenParagraphs.get(text) ?? 0) + 1
      seenParagraphs.set(text, occurrence)
      return { key: `${occurrence}:${text.slice(0, 48)}`, text }
    })

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 md:py-10">
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex flex-wrap items-center gap-2 text-sm text-muted-foreground"
      >
        <Link
          to="/shows/$slug"
          params={{ slug: show.slug }}
          className="font-medium text-foreground hover:underline"
        >
          {show.title}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="truncate">Episode</span>
      </nav>

      <div className="grid gap-10 lg:grid-cols-[300px_minmax(0,1fr)]">
        <div className="mx-auto w-full max-w-[280px] lg:mx-0">
          <div className="relative">
            <div
              className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-tr from-primary/25 via-brand/20 to-accent opacity-70 blur-2xl"
              aria-hidden="true"
            />
            <EpisodeArt
              src={episode.artworkUrl ?? show.artworkUrl}
              alt={`${show.title} cover`}
              priority
              className="w-full rounded-3xl shadow-2xl ring-1 ring-black/10"
            />
          </div>

          <div className="mt-6 space-y-3">
            <Button
              size="lg"
              onClick={() => playEpisode(episode)}
              className="h-12 w-full rounded-full bg-brand text-base text-brand-foreground shadow-lg shadow-brand/25 hover:bg-brand/90"
            >
              {active && loading && playing ? (
                <Loader2 className="size-5 animate-spin" />
              ) : playing ? (
                <Pause className="size-5 fill-current" />
              ) : (
                <Play className="size-5 fill-current" />
              )}
              {active ? (playing ? "Pause episode" : "Resume episode") : "Play episode"}
            </Button>
            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="outline"
                onClick={() => void toggleFavorite()}
                disabled={favoritePending}
                aria-pressed={favorited}
                className="rounded-full px-2"
              >
                <Heart className={favorited ? "size-4 fill-brand text-brand" : "size-4"} />
                <span className="sr-only sm:not-sr-only">{favorited ? "Saved" : "Save"}</span>
              </Button>
              <QueueButton
                episode={episode}
                compactLabel={{ idle: "Queue", active: "Queued" }}
                className="h-9 rounded-full border px-2"
              />
              <Button variant="outline" onClick={() => void share()} className="rounded-full px-2">
                {copied ? <Check className="size-4 text-brand" /> : <Share2 className="size-4" />}
                <span className="sr-only sm:not-sr-only">{copied ? "Copied" : "Share"}</span>
              </Button>
            </div>
          </div>

          <dl className="mt-6 space-y-3 rounded-2xl border bg-surface/60 p-4 text-sm">
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Published</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium">
                <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
                {formatDateLong(episode.publishedAt)}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Duration</dt>
              <dd className="inline-flex items-center gap-1.5 font-medium">
                <Clock3 className="size-4 text-muted-foreground" aria-hidden="true" />
                {formatDuration(episode.durationSeconds)}
              </dd>
            </div>
            {typeof episode.episodeNumber === "number" && (
              <div className="flex items-center justify-between gap-3">
                <dt className="text-muted-foreground">Episode</dt>
                <dd className="font-medium">#{episode.episodeNumber}</dd>
              </div>
            )}
            <div className="flex items-center justify-between gap-3">
              <dt className="text-muted-foreground">Audio</dt>
              <dd className="font-medium">
                {episode.audioKind === "r2" ? "Hosted on Pod" : "Publisher feed"}
              </dd>
            </div>
          </dl>
        </div>

        <div className="min-w-0">
          <Link
            to="/shows/$slug"
            params={{ slug: show.slug }}
            className="inline-flex items-center gap-2.5 rounded-full py-1 pr-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <EpisodeArt src={show.artworkUrl} alt="" className="size-8 rounded-full" />
            {show.title}
          </Link>
          <h1 className="font-display mt-4 text-3xl font-semibold leading-[1.1] tracking-tight text-balance md:text-5xl">
            {episode.title}
          </h1>
          <p className="mt-3 text-sm text-muted-foreground">
            {formatDateLong(episode.publishedAt)} · {formatDuration(episode.durationSeconds)}
          </p>
          {playerError && active && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{playerError}</span>
            </div>
          )}

          <div className="mt-7 space-y-4 text-base leading-relaxed text-foreground/90">
            {descriptionParagraphs.length > 0 ? (
              descriptionParagraphs.map((paragraph) => (
                <p key={paragraph.key} className="whitespace-pre-line text-pretty">
                  {paragraph.text}
                </p>
              ))
            ) : (
              <p className="text-muted-foreground">No description provided for this episode.</p>
            )}
          </div>

          {(episode.license || episode.attribution || episode.audioKind === "external") && (
            <section className="mt-8 space-y-1.5 rounded-2xl border bg-surface/50 p-4 text-xs leading-relaxed text-muted-foreground">
              {episode.license && (
                <p>
                  <span className="font-semibold text-foreground">License:</span> {episode.license}
                </p>
              )}
              {episode.attribution && (
                <p>
                  <span className="font-semibold text-foreground">Attribution:</span>{" "}
                  {episode.attribution}
                </p>
              )}
              {episode.audioKind === "external" && (
                <p className="break-all">
                  <span className="font-semibold text-foreground">Audio source:</span>{" "}
                  {episode.audioUrl}
                </p>
              )}
            </section>
          )}

          <div className="mt-6 flex items-center gap-2 text-xs text-muted-foreground">
            <Link2 className="size-3.5" aria-hidden="true" />
            <span className="break-all">/episodes/{episode.slug}</span>
          </div>

          {moreFromShow.length > 0 && (
            <section className="mt-12" aria-labelledby="more-heading">
              <h2
                id="more-heading"
                className="font-display mb-3 text-2xl font-semibold tracking-tight"
              >
                More from {show.title}
              </h2>
              <div className="flex flex-col gap-1">
                {moreFromShow.slice(0, 6).map((item) => (
                  <EpisodeRow key={item.id} episode={item} hideShowName />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  )
}
