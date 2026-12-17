import { Link } from "@tanstack/react-router"
import { AlertTriangle, ArrowLeft, Compass, RefreshCw, Search } from "lucide-react"
import { useCommandPalette } from "@/components/command-palette"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

export function PageSkeleton() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10" aria-busy="true" aria-live="polite">
      <span className="sr-only">Loading…</span>
      <div className="grid items-center gap-8 md:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-4">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-12 w-full max-w-xl" />
          <Skeleton className="h-12 w-4/5 max-w-lg" />
          <Skeleton className="h-4 w-full max-w-lg" />
          <Skeleton className="h-4 w-3/4 max-w-md" />
          <div className="flex gap-3 pt-2">
            <Skeleton className="h-12 w-40 rounded-full" />
            <Skeleton className="h-12 w-36 rounded-full" />
          </div>
        </div>
        <Skeleton className="mx-auto aspect-square w-full max-w-sm rounded-[2rem]" />
      </div>
      <div className="mt-14 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
        {Array.from({ length: 5 }, (_, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: fixed-length static skeleton list
          <div key={index} className="space-y-3">
            <Skeleton className="aspect-square w-full rounded-2xl" />
            <Skeleton className="h-4 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function PageError({ error, reset }: { error: unknown; reset: () => void }) {
  const detail = error instanceof Error ? error.message : null
  return (
    <div
      className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-24 text-center"
      role="alert"
    >
      <span className="mb-5 grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
        <AlertTriangle className="size-7" aria-hidden="true" />
      </span>
      <h1 className="font-display text-3xl font-semibold">Something went wrong</h1>
      <p className="mt-2 text-muted-foreground">
        We couldn't load this page. It might be a temporary hiccup — try again in a moment.
      </p>
      {detail && (
        <p className="mt-3 rounded-lg bg-surface px-3 py-1.5 font-mono text-xs text-muted-foreground">
          {detail}
        </p>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>
          <RefreshCw className="size-4" />
          Try again
        </Button>
        <Button asChild variant="outline">
          <Link to="/">
            <ArrowLeft className="size-4" />
            Back to Discover
          </Link>
        </Button>
      </div>
    </div>
  )
}

export function NotFoundContent() {
  const { openPalette } = useCommandPalette()
  return (
    <div className="mx-auto flex w-full max-w-xl flex-col items-center px-4 py-24 text-center">
      <p
        className="font-display text-7xl font-bold tracking-tight text-brand md:text-8xl"
        aria-hidden="true"
      >
        404
      </p>
      <h1 className="font-display mt-4 text-3xl font-semibold md:text-4xl">
        This page went off air
      </h1>
      <p className="mt-3 max-w-md text-muted-foreground">
        The link may be broken, the episode may have been removed, or the page never existed. Try a
        search instead.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-3">
        <Button asChild className="rounded-full">
          <Link to="/">
            <Compass className="size-4" />
            Discover podcasts
          </Link>
        </Button>
        <Button variant="outline" className="rounded-full" onClick={openPalette}>
          <Search className="size-4" />
          Search podcasts
        </Button>
      </div>
    </div>
  )
}
