import { createFileRoute, Link } from "@tanstack/react-router"
import { ArrowRight, CalendarDays, Clock3, Loader2, Pause, Play, Sparkles } from "lucide-react"
import { EpisodeArt } from "@/components/episode-art"
import { ContinueCard, EpisodeTile } from "@/components/episode-card"
import { PageError, PageSkeleton } from "@/components/page-states"
import { usePlayer } from "@/components/player/player-context"
import { SectionHeading } from "@/components/section-heading"
import { ShowCard } from "@/components/show-card"
import { Button } from "@/components/ui/button"
import { formatDateLong, formatDuration } from "@/lib/format"
import { absoluteUrl, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/site"
import { getHomeDataFn } from "@/server/functions"

export const Route = createFileRoute("/")({
  loader: () => getHomeDataFn(),
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: ({ loaderData }) => {
    const origin = loaderData?.origin
    const image = absoluteUrl(loaderData?.hero?.artworkUrl, origin)
    const url = origin ? `${origin}/` : null
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: "Pod",
      description: SITE_DESCRIPTION,
      url: url ?? "https://pod.nandanvarma.com/",
      applicationCategory: "EntertainmentApplication",
      operatingSystem: "Web",
      author: {
        "@type": "Person",
        name: "Nandan Varma",
        url: "https://www.nandan.fyi",
      },
    }
    return {
      meta: [
        { title: SITE_TITLE },
        { name: "description", content: SITE_DESCRIPTION },
        { property: "og:title", content: SITE_TITLE },
        { property: "og:description", content: SITE_DESCRIPTION },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(url ? [{ property: "og:url", content: url }] : []),
        { name: "twitter:title", content: SITE_TITLE },
        { name: "twitter:description", content: SITE_DESCRIPTION },
        ...(image
          ? [
              { property: "og:image", content: image },
              { name: "twitter:image", content: image },
            ]
          : []),
      ],
      links: url ? [{ rel: "canonical", href: url }] : [],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    }
  },
  component: HomePage,
})

function HomePage() {
  const data = Route.useLoaderData()
  const { hero, featuredShows, latestEpisodes, categories, continueListening, stats } = data

  return (
    <main>
      {hero && <HeroEpisode hero={hero} stats={stats} />}

      {continueListening.length > 0 && (
        <section className="mx-auto max-w-6xl px-4 pt-12" aria-labelledby="continue-heading">
          <SectionHeading
            eyebrow="Pick up where you left off"
            title="Continue listening"
            action={
              <Button asChild variant="ghost" size="sm" className="rounded-full">
                <Link to="/library">
                  View library
                  <ArrowRight className="size-4" />
                </Link>
              </Button>
            }
          />
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2">
            {continueListening.map((item) => (
              <ContinueCard key={item.id} item={item} />
            ))}
          </div>
        </section>
      )}

      <section className="mx-auto max-w-6xl px-4 pt-14" aria-labelledby="featured-heading">
        <SectionHeading
          eyebrow="Curated for you"
          title="Featured shows"
          description="Hand-picked podcasts across science, technology, history, design, news, storytelling and music."
          action={
            <Button asChild variant="ghost" size="sm" className="rounded-full">
              <Link to="/shows">
                Browse all shows
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          }
        />
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {featuredShows.map((show, index) => (
            <ShowCard key={show.id} show={show} priority={index < 3} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-12" aria-label="Browse by category">
        <div className="flex flex-wrap gap-2">
          <Link
            to="/shows"
            className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            All shows
          </Link>
          {categories.map((category) => (
            <Link
              key={category.slug}
              to="/shows"
              search={{ category: category.slug }}
              className="rounded-full border bg-card px-4 py-2 text-sm font-medium text-foreground transition-colors hover:border-brand/50 hover:bg-accent"
            >
              {category.name}
              <span className="ml-1.5 text-xs text-muted-foreground">{category.showCount}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-12" aria-labelledby="fresh-heading">
        <SectionHeading
          eyebrow="New this week"
          title="Fresh episodes"
          description="The latest releases from every show in the library, newest first."
        />
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-4">
          {latestEpisodes.map((episode) => (
            <EpisodeTile key={episode.id} episode={episode} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-16">
        <div className="relative overflow-hidden rounded-3xl bg-primary px-6 py-8 text-primary-foreground shadow-xl md:px-10 md:py-10">
          <div
            className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-brand/35 blur-3xl"
            aria-hidden="true"
          />
          <div className="relative flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary-foreground/75">
                Public domain showcase
              </p>
              <h2 className="font-display mt-2 text-3xl font-semibold text-balance">
                Grimms' Fairy Tales, hosted right here on Pod
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-primary-foreground/80">
                Short LibriVox readings streamed from Pod's own storage with instant seeking.
                Licensed public domain and ready to play in under a minute.
              </p>
            </div>
            <Button
              asChild
              size="lg"
              className="h-12 shrink-0 rounded-full bg-brand px-6 text-brand-foreground shadow-lg hover:bg-brand/90"
            >
              <Link to="/shows/$slug" params={{ slug: "grimms-fairy-tales" }}>
                Explore the collection
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </section>
    </main>
  )
}

function HeroEpisode({
  hero,
  stats,
}: {
  hero: NonNullable<ReturnType<typeof Route.useLoaderData>["hero"]>
  stats: { shows: number; episodes: number }
}) {
  const { current, isPlaying, loading, playEpisode } = usePlayer()
  const active = current?.id === hero.id
  const playing = active && isPlaying
  const eyebrowCategory = hero.audioKind === "r2" ? "Featured · Hosted on Pod" : "Featured episode"

  return (
    <section className="relative overflow-hidden border-b">
      <div
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(60%_60%_at_85%_10%,color-mix(in_oklab,var(--color-brand)_18%,transparent),transparent_70%),radial-gradient(50%_50%_at_10%_20%,color-mix(in_oklab,var(--color-primary)_16%,transparent),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-10 md:grid-cols-[1.15fr_0.85fr] md:py-16">
        <div className="animate-rise-in">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border bg-card/70 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand shadow-sm">
            <Sparkles className="size-3.5" aria-hidden="true" />
            {eyebrowCategory}
          </p>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight text-balance md:text-6xl">
            {hero.title}
          </h1>
          <p className="mt-4 line-clamp-3 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
            {hero.description}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <Button
              size="lg"
              onClick={() => playEpisode(hero)}
              className="h-12 rounded-full bg-brand px-6 text-brand-foreground shadow-lg shadow-brand/25 hover:bg-brand/90"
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
            <Button asChild variant="outline" size="lg" className="h-12 rounded-full px-6">
              <Link to="/episodes/$slug" params={{ slug: hero.slug }}>
                Episode details
              </Link>
            </Button>
            <Link
              to="/shows/$slug"
              params={{ slug: hero.showSlug }}
              className="px-2 text-sm font-medium text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {hero.showTitle}
            </Link>
          </div>

          <dl className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            <div className="inline-flex items-center gap-1.5">
              <dt className="sr-only">Duration</dt>
              <Clock3 className="size-4" aria-hidden="true" />
              <dd>{formatDuration(hero.durationSeconds)}</dd>
            </div>
            <div className="inline-flex items-center gap-1.5">
              <dt className="sr-only">Published</dt>
              <CalendarDays className="size-4" aria-hidden="true" />
              <dd>{formatDateLong(hero.publishedAt)}</dd>
            </div>
            <div className="inline-flex items-center gap-1.5">
              <dt className="sr-only">Library size</dt>
              <dd>
                {stats.shows} shows · {stats.episodes} episodes
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative mx-auto w-full max-w-xs animate-rise-in sm:max-w-sm md:max-w-md">
          <div
            className="absolute -inset-8 rounded-full bg-gradient-to-tr from-primary/30 via-brand/30 to-accent opacity-70 blur-3xl"
            aria-hidden="true"
          />
          <Link
            to="/episodes/$slug"
            params={{ slug: hero.slug }}
            className="relative block rounded-[2rem] outline-none transition-transform duration-500 hover:rotate-0 hover:scale-[1.015] focus-visible:ring-2 focus-visible:ring-ring md:rotate-1"
            aria-label={`Open ${hero.title}`}
          >
            <EpisodeArt
              src={hero.artworkUrl}
              alt={`${hero.showTitle} cover`}
              priority
              className="w-full rounded-[2rem] shadow-2xl ring-1 ring-black/10"
            />
          </Link>
        </div>
      </div>
    </section>
  )
}
