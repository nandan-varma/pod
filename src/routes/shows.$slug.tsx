import { createFileRoute, Link, notFound, useRouter } from "@tanstack/react-router"
import {
  Bell,
  BellRing,
  CalendarDays,
  Clock3,
  ExternalLink,
  Globe,
  Loader2,
  Play,
  Rss,
} from "lucide-react"
import { useEffect, useState } from "react"
import { toast } from "sonner"
import { EmptyState } from "@/components/empty-state"
import { EpisodeArt } from "@/components/episode-art"
import { EpisodeRow } from "@/components/episode-card"
import { PageError, PageSkeleton } from "@/components/page-states"
import { usePlayer } from "@/components/player/player-context"
import { useViewer } from "@/components/session-context"
import { Button } from "@/components/ui/button"
import { formatDateLong } from "@/lib/format"
import { absoluteUrl, SITE_NAME, truncate } from "@/lib/site"
import { getShowPageFn, toggleSubscriptionFn } from "@/server/functions"

export const Route = createFileRoute("/shows/$slug")({
  loader: async ({ params }) => {
    const data = await getShowPageFn({ data: { slug: params.slug } })
    if (!data) throw notFound()
    return data
  },
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: ({ loaderData }) => {
    if (!loaderData) return {}
    const { show, origin } = loaderData
    const description = truncate(
      show.description || `Listen to ${show.title} on ${SITE_NAME}.`,
      155,
    )
    const image = absoluteUrl(show.artworkUrl, origin)
    const url = `${origin}/shows/${show.slug}`
    const title = `${show.title} · ${SITE_NAME}`
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "PodcastSeries",
      name: show.title,
      description,
      url,
      ...(image ? { image } : {}),
      author: { "@type": "Person", name: show.author },
    }
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: url },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:card", content: "summary_large_image" },
              { name: "twitter:title", content: title },
              { name: "twitter:description", content: description },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    }
  },
  component: ShowPage,
})

function ShowPage() {
  const { show, episodes, isSubscribed } = Route.useLoaderData()
  const viewer = useViewer()
  const router = useRouter()
  const { current, isPlaying, loading, playEpisode } = usePlayer()
  const [subscribed, setSubscribed] = useState(isSubscribed)
  const [pending, setPending] = useState(false)

  useEffect(() => {
    setSubscribed(isSubscribed)
  }, [isSubscribed])

  const latest = episodes[0]
  const latestActive = latest && current?.id === latest.id && isPlaying

  const toggleSubscribe = async () => {
    if (!viewer) {
      toast.message("Sign in to follow shows", {
        description: "Follow shows to keep them one tap away in your library.",
      })
      return
    }
    setPending(true)
    const optimistic = !subscribed
    setSubscribed(optimistic)
    try {
      const result = await toggleSubscriptionFn({ data: { showId: show.id } })
      setSubscribed(result.subscribed)
      toast.success(result.subscribed ? "Following show" : "Unfollowed show", {
        description: show.title,
      })
      void router.invalidate()
    } catch {
      setSubscribed(!optimistic)
      toast.error("Couldn't update your follows. Please try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <main>
      <section className="relative overflow-hidden border-b">
        {show.artworkUrl && (
          <div
            className="pointer-events-none absolute inset-0 -z-10 scale-110 bg-cover bg-center opacity-25 blur-3xl dark:opacity-30"
            style={{ backgroundImage: `url("${show.artworkUrl}")` }}
            aria-hidden="true"
          />
        )}
        <div
          className="absolute inset-0 -z-10 bg-gradient-to-b from-background/60 via-background/80 to-background"
          aria-hidden="true"
        />
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 md:flex-row md:items-end md:py-12">
          <EpisodeArt
            src={show.artworkUrl}
            alt={`${show.title} cover`}
            priority
            className="w-40 shrink-0 rounded-3xl shadow-2xl ring-1 ring-black/10 sm:w-48 md:w-56"
          />
          <div className="min-w-0 flex-1">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {show.categories.map((category) => (
                <Link
                  key={category.slug}
                  to="/shows"
                  search={{ category: category.slug }}
                  className="rounded-full bg-surface px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                >
                  {category.name}
                </Link>
              ))}
              {show.featured && (
                <span className="rounded-full bg-brand-soft px-2.5 py-1 text-xs font-semibold uppercase tracking-wider text-foreground">
                  Featured
                </span>
              )}
            </div>
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-balance md:text-5xl">
              {show.title}
            </h1>
            <p className="mt-2 text-base font-medium text-muted-foreground">{show.author}</p>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              {latest && (
                <Button
                  size="lg"
                  onClick={() => playEpisode(latest)}
                  className="h-12 rounded-full bg-brand px-6 text-brand-foreground shadow-lg shadow-brand/25 hover:bg-brand/90"
                >
                  {latestActive && loading ? (
                    <Loader2 className="size-5 animate-spin" />
                  ) : (
                    <Play className="size-5 fill-current" />
                  )}
                  {latestActive ? "Pause latest" : "Play latest episode"}
                </Button>
              )}
              <Button
                size="lg"
                variant={subscribed ? "secondary" : "outline"}
                onClick={() => void toggleSubscribe()}
                disabled={pending}
                aria-pressed={subscribed}
                className="h-12 rounded-full px-6"
              >
                {subscribed ? <BellRing className="size-4" /> : <Bell className="size-4" />}
                {subscribed ? "Following" : "Follow"}
              </Button>
              {show.website && (
                <Button asChild variant="ghost" size="lg" className="h-12 rounded-full px-4">
                  <a href={show.website} target="_blank" rel="noreferrer noopener">
                    <Globe className="size-4" />
                    Website
                    <ExternalLink className="size-3.5 opacity-60" />
                  </a>
                </Button>
              )}
            </div>

            <dl className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
              <div className="inline-flex items-center gap-1.5">
                <dt className="sr-only">Episodes</dt>
                <Clock3 className="size-4" aria-hidden="true" />
                <dd>{episodes.length} episodes</dd>
              </div>
              {show.latestEpisodeAt && (
                <div className="inline-flex items-center gap-1.5">
                  <dt className="sr-only">Latest episode</dt>
                  <CalendarDays className="size-4" aria-hidden="true" />
                  <dd>Latest {formatDateLong(show.latestEpisodeAt)}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-10 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section aria-labelledby="episodes-heading">
          <h2
            id="episodes-heading"
            className="font-display mb-4 text-2xl font-semibold tracking-tight"
          >
            Episodes
          </h2>
          {episodes.length === 0 ? (
            <EmptyState
              icon={Clock3}
              title="No episodes yet"
              description="When this show publishes an episode, it will appear here."
            />
          ) : (
            <div className="flex flex-col gap-1">
              {episodes.map((episode, index) => (
                <EpisodeRow key={episode.id} episode={episode} index={index} hideShowName />
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-6">
          <section className="rounded-2xl border bg-surface/60 p-5" aria-labelledby="about-heading">
            <h2 id="about-heading" className="font-display mb-2 text-lg font-semibold">
              About this show
            </h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {show.description || "No description provided."}
            </p>
          </section>

          <section
            className="rounded-2xl border bg-card p-5 text-sm shadow-sm"
            aria-labelledby="credits-heading"
          >
            <h2
              id="credits-heading"
              className="font-display mb-3 flex items-center gap-2 text-lg font-semibold"
            >
              <Rss className="size-4 text-brand" aria-hidden="true" />
              Source &amp; credits
            </h2>
            <dl className="space-y-3 text-xs leading-relaxed text-muted-foreground">
              <div>
                <dt className="font-semibold uppercase tracking-wider text-foreground">Author</dt>
                <dd className="mt-0.5">{show.author}</dd>
              </div>
              {show.feedUrl ? (
                <div>
                  <dt className="font-semibold uppercase tracking-wider text-foreground">
                    Source feed
                  </dt>
                  <dd className="mt-0.5">
                    <a
                      href={show.feedUrl}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="break-all text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
                    >
                      {show.feedUrl}
                    </a>
                  </dd>
                </div>
              ) : (
                <div>
                  <dt className="font-semibold uppercase tracking-wider text-foreground">
                    Hosting
                  </dt>
                  <dd className="mt-0.5">Audio hosted on Pod (Cloudflare R2)</dd>
                </div>
              )}
              {show.license && (
                <div>
                  <dt className="font-semibold uppercase tracking-wider text-foreground">
                    License
                  </dt>
                  <dd className="mt-0.5">{show.license}</dd>
                </div>
              )}
              {show.attribution && (
                <div>
                  <dt className="font-semibold uppercase tracking-wider text-foreground">
                    Attribution
                  </dt>
                  <dd className="mt-0.5">{show.attribution}</dd>
                </div>
              )}
              {show.website && (
                <div>
                  <dt className="font-semibold uppercase tracking-wider text-foreground">
                    Website
                  </dt>
                  <dd className="mt-0.5">
                    <a
                      href={show.website}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="break-all text-foreground underline decoration-border underline-offset-2 hover:decoration-foreground"
                    >
                      {show.website}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        </aside>
      </div>
    </main>
  )
}
