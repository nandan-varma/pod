import type { QueryClient } from "@tanstack/react-query"
import { QueryClientProvider } from "@tanstack/react-query"
import {
  createRootRouteWithContext,
  type ErrorComponentProps,
  HeadContent,
  Link,
  Outlet,
  Scripts,
} from "@tanstack/react-router"
import { AudioLines } from "lucide-react"
import type { ReactNode } from "react"
import { CommandPaletteProvider } from "@/components/command-palette"
import { PageError } from "@/components/page-states"
import { NowPlayingSheet } from "@/components/player/now-playing-sheet"
import { PlayerProvider } from "@/components/player/player-context"
import { PlayerDock } from "@/components/player/player-dock"
import { SessionProvider } from "@/components/session-context"
import { SiteHeader } from "@/components/site-header"
import { ThemeToggle } from "@/components/theme-toggle"
import { Toaster } from "@/components/ui/sonner"
import { TooltipProvider } from "@/components/ui/tooltip"
import { themeInitScript } from "@/lib/theme"
import { getViewerFn } from "@/server/functions"
import appCss from "@/styles.css?url"

const SITE_NAME = "Pod"
const SITE_TITLE = "Pod — Podcasts worth your ears"
const SITE_DESCRIPTION =
  "A personal podcast library. Stream fresh episodes from the shows you love, sync your progress across devices, and discover something new."

interface RouterContext {
  queryClient: QueryClient
}

export const Route = createRootRouteWithContext<RouterContext>()({
  loader: async () => ({ viewer: await getViewerFn() }),
  staleTime: 30_000,
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "color-scheme", content: "light dark" },
      { name: "theme-color", media: "(prefers-color-scheme: light)", content: "#faf7f2" },
      { name: "theme-color", media: "(prefers-color-scheme: dark)", content: "#0c0b12" },
      { title: SITE_TITLE },
      { name: "description", content: SITE_DESCRIPTION },
      { property: "og:title", content: SITE_TITLE },
      { property: "og:description", content: SITE_DESCRIPTION },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: SITE_TITLE },
      { name: "twitter:description", content: SITE_DESCRIPTION },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" },
    ],
  }),
  component: RootComponent,
  errorComponent: RootErrorComponent,
  notFoundComponent: RootNotFoundComponent,
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: static pre-paint theme script, no user input */}
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <HeadContent />
      </head>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-primary-foreground"
        >
          Skip to content
        </a>
        {children}
        <Scripts />
      </body>
    </html>
  )
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext()
  const { viewer } = Route.useLoaderData()
  return (
    <RootDocument>
      <QueryClientProvider client={queryClient}>
        <SessionProvider viewer={viewer}>
          <PlayerProvider>
            <TooltipProvider delayDuration={250}>
              <CommandPaletteProvider>
                <div className="flex min-h-dvh flex-col">
                  <SiteHeader />
                  <div id="main-content" className="flex-1">
                    <Outlet />
                  </div>
                  <SiteFooter />
                </div>
                <PlayerDock />
                <NowPlayingSheet />
                <Toaster position="top-center" richColors closeButton />
              </CommandPaletteProvider>
            </TooltipProvider>
          </PlayerProvider>
        </SessionProvider>
      </QueryClientProvider>
    </RootDocument>
  )
}

function SiteFooter() {
  return (
    <footer className="mt-16 w-full border-t pb-32 pt-10 md:pb-36">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-4 text-center sm:flex-row sm:text-left">
        <div className="flex items-center gap-2.5">
          <span className="grid size-8 place-items-center rounded-lg bg-primary text-brand">
            <AudioLines className="size-4" aria-hidden="true" />
          </span>
          <div>
            <p className="font-display text-lg font-bold leading-none">Pod</p>
            <p className="mt-1 text-xs text-muted-foreground">
              A personal podcast library. Episodes stream from each publisher's public RSS feed.
            </p>
          </div>
        </div>
        <nav aria-label="Footer" className="flex items-center gap-4 text-sm text-muted-foreground">
          <Link to="/shows" className="hover:text-foreground hover:underline">
            Shows
          </Link>
          <Link to="/library" className="hover:text-foreground hover:underline">
            Library
          </Link>
          <Link to="/upload" className="hover:text-foreground hover:underline">
            Publish
          </Link>
          <a
            href="https://www.nandan.fyi/projects/podcasts"
            className="hover:text-foreground hover:underline"
          >
            by Nandan Varma
          </a>
        </nav>
      </div>
    </footer>
  )
}

function RootErrorComponent({ error, reset }: ErrorComponentProps) {
  return (
    <RootDocument>
      <div className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-brand">
              <AudioLines className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-2xl font-bold leading-none tracking-tight">Pod</span>
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex-1">
          <PageError error={error} reset={reset} />
        </div>
      </div>
    </RootDocument>
  )
}

function RootNotFoundComponent() {
  return (
    <RootDocument>
      <div className="flex min-h-dvh flex-col">
        <div className="flex items-center justify-between border-b px-4 py-3">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-brand">
              <AudioLines className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-2xl font-bold leading-none tracking-tight">Pod</span>
          </Link>
          <ThemeToggle />
        </div>
        <div className="flex-1">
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
              The link may be broken, the episode may have been removed, or the page never existed.
            </p>
            <Link
              to="/"
              className="mt-7 inline-flex h-10 items-center rounded-full bg-primary px-6 text-sm font-medium text-primary-foreground"
            >
              Back to Discover
            </Link>
          </div>
        </div>
      </div>
    </RootDocument>
  )
}
