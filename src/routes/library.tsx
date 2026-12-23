import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router"
import { Bell, Headphones, Heart, ListMusic, Play, X } from "lucide-react"
import { toast } from "sonner"
import { EmptyState } from "@/components/empty-state"
import { EpisodeArt } from "@/components/episode-art"
import { ContinueCard, EpisodeRow } from "@/components/episode-card"
import { PageError, PageSkeleton } from "@/components/page-states"
import { PlayButton } from "@/components/play-button"
import { usePlayer } from "@/components/player/player-context"
import { SectionHeading } from "@/components/section-heading"
import { ShowCard } from "@/components/show-card"
import { Button } from "@/components/ui/button"
import { formatDuration } from "@/lib/format"
import { getLibraryFn, getViewerFn } from "@/server/functions"

export const Route = createFileRoute("/library")({
  loader: async () => {
    const viewer = await getViewerFn()
    if (!viewer) {
      throw redirect({ to: "/login", search: { redirect: "/library" } })
    }
    const library = await getLibraryFn()
    return { viewer, library }
  },
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: () => ({
    meta: [
      { title: "Your library · Pod" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content:
          "Continue listening, your Up Next queue, followed shows and favorite episodes — synced to your Pod account.",
      },
    ],
  }),
  component: LibraryPage,
})

function LibraryPage() {
  const { viewer, library } = Route.useLoaderData()
  const router = useRouter()
  const player = usePlayer()
  const { continueListening, favorites, subscriptions, queue } = library

  const removeQueued = (episodeId: number) => {
    player.removeFromQueue(episodeId)
    void router.invalidate()
  }

  const clearAll = () => {
    player.clearQueue()
    void router.invalidate()
    toast.success("Queue cleared")
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 md:py-10">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">
          Signed in as {viewer.email}
        </p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
          Your library
        </h1>
        <p className="mt-2 text-muted-foreground">
          Everything you've saved, queued and started — synced across your devices.
        </p>
      </div>

      <section aria-labelledby="library-continue" className="mb-14">
        <SectionHeading eyebrow="Jump back in" title="Continue listening" />
        {continueListening.length === 0 ? (
          <EmptyState
            icon={Headphones}
            title="Nothing in progress yet"
            description="Start an episode and your place will be saved here automatically."
            action={
              <Button asChild className="rounded-full">
                <Link to="/shows" search={{}}>
                  Browse shows
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2">
            {continueListening.map((item) => (
              <ContinueCard key={item.id} item={item} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="library-queue" className="mb-14">
        <SectionHeading
          eyebrow="Play next"
          title="Up Next"
          description="Episodes line up here when you add them from any show or episode page."
          action={
            queue.length > 0 ? (
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full text-muted-foreground"
                onClick={clearAll}
              >
                Clear queue
              </Button>
            ) : undefined
          }
        />
        {queue.length === 0 ? (
          <EmptyState
            icon={ListMusic}
            title="Your queue is empty"
            description="Tap the queue icon on any episode to line it up for later."
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/shows" search={{}}>
                  Find something to listen to
                </Link>
              </Button>
            }
          />
        ) : (
          <ol className="divide-y rounded-2xl border bg-card shadow-sm">
            {queue.map((item, index) => (
              <li key={item.id} className="flex items-center gap-3 p-3 sm:gap-4">
                <span className="w-6 shrink-0 text-center text-sm font-semibold tabular-nums text-muted-foreground">
                  {index + 1}
                </span>
                <EpisodeArt
                  src={item.artworkUrl}
                  alt=""
                  className="size-12 rounded-xl sm:size-14"
                />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/episodes/$slug"
                    params={{ slug: item.slug }}
                    className="line-clamp-1 font-semibold hover:underline"
                  >
                    {item.title}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">
                    {item.showTitle} · {formatDuration(item.durationSeconds)}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  className="hidden rounded-full sm:inline-flex"
                  onClick={() => {
                    const next = queue[index + 1]
                    player.playEpisode(item, { queue: next ? queue.slice(index + 1) : [] })
                    void router.invalidate()
                  }}
                >
                  <Play className="size-4" />
                  Play now
                </Button>
                <PlayButton episode={item} size="sm" tone="primary" />
                <Button
                  variant="ghost"
                  size="icon"
                  className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-destructive"
                  onClick={() => removeQueued(item.id)}
                  aria-label={`Remove ${item.title} from Up Next`}
                >
                  <X className="size-4" />
                </Button>
              </li>
            ))}
          </ol>
        )}
      </section>

      <section aria-labelledby="library-following" className="mb-14">
        <SectionHeading eyebrow="Shows you follow" title="Following" />
        {subscriptions.length === 0 ? (
          <EmptyState
            icon={Bell}
            title="You're not following any shows yet"
            description="Follow a show to keep it pinned to your library."
            action={
              <Button asChild className="rounded-full">
                <Link to="/shows" search={{}}>
                  Discover shows
                </Link>
              </Button>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
            {subscriptions.map((show) => (
              <ShowCard key={show.id} show={show} />
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="library-favorites">
        <SectionHeading eyebrow="Saved for later" title="Favorites" />
        {favorites.length === 0 ? (
          <EmptyState
            icon={Heart}
            title="No favorites yet"
            description="Tap Save on an episode page and it will show up here."
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/">Explore Discover</Link>
              </Button>
            }
          />
        ) : (
          <div className="flex flex-col gap-1">
            {favorites.map((episode) => (
              <EpisodeRow key={episode.id} episode={episode} />
            ))}
          </div>
        )}
      </section>
    </main>
  )
}
