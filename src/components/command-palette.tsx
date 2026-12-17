import { useQuery } from "@tanstack/react-query"
import { useNavigate } from "@tanstack/react-router"
import {
  ArrowUpRight,
  Clock3,
  Compass,
  Heart,
  Library,
  Loader2,
  Search,
  SearchX,
  Settings2,
  Upload,
} from "lucide-react"
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react"
import { EpisodeArt } from "@/components/episode-art"
import { useViewer } from "@/components/session-context"
import {
  Command,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { useDebouncedValue } from "@/hooks/use-debounced-value"
import { formatDuration } from "@/lib/format"
import type { SearchResult } from "@/lib/types"

interface CommandPaletteContextValue {
  open: boolean
  setOpen: (open: boolean) => void
  openPalette: () => void
}

const CommandPaletteContext = createContext<CommandPaletteContextValue | null>(null)

export function CommandPaletteProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const typing =
        target &&
        (target.closest("input, textarea, select, [contenteditable='true']") ||
          target.getAttribute("role") === "combobox")
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault()
        setOpen((previous) => !previous)
        return
      }
      if (event.key === "/" && !typing && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault()
        setOpen(true)
      }
      if (event.key === "Escape") setOpen(false)
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  const value = useMemo<CommandPaletteContextValue>(
    () => ({ open, setOpen, openPalette: () => setOpen(true) }),
    [open],
  )

  return (
    <CommandPaletteContext.Provider value={value}>
      {children}
      <CommandPalette open={open} setOpen={setOpen} />
    </CommandPaletteContext.Provider>
  )
}

export function useCommandPalette(): CommandPaletteContextValue {
  const context = useContext(CommandPaletteContext)
  if (!context) throw new Error("useCommandPalette must be used within CommandPaletteProvider")
  return context
}

async function fetchSearch(query: string, signal: AbortSignal): Promise<SearchResult[]> {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}&limit=16`, {
    signal,
    credentials: "same-origin",
  })
  if (!response.ok) throw new Error("Search is unavailable right now.")
  const payload = (await response.json()) as { results: SearchResult[] }
  return payload.results
}

function CommandPalette({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  const navigate = useNavigate()
  const viewer = useViewer()
  const [query, setQuery] = useState("")
  const debouncedQuery = useDebouncedValue(query.trim(), 150)

  useEffect(() => {
    if (!open) {
      setQuery("")
    }
  }, [open])

  const searchQuery = useQuery({
    queryKey: ["search", debouncedQuery],
    queryFn: ({ signal }) => fetchSearch(debouncedQuery, signal),
    enabled: open && debouncedQuery.length > 0,
    staleTime: 30_000,
    retry: false,
  })

  const go = useCallback(
    (to: string) => {
      setOpen(false)
      void navigate({ to })
    },
    [navigate, setOpen],
  )

  const results = debouncedQuery.length > 0 ? (searchQuery.data ?? []) : []
  const shows = results.filter((result) => result.type === "show")
  const episodes = results.filter((result) => result.type === "episode")
  const showLoading =
    debouncedQuery.length > 0 && (searchQuery.isLoading || query.trim() !== debouncedQuery)
  const trimmed = query.trim()

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        data-command-palette
        className="top-[10%] max-w-[calc(100%-1.5rem)] translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 shadow-2xl sm:max-w-xl"
      >
        <DialogTitle className="sr-only">Search Pod</DialogTitle>
        <DialogDescription className="sr-only">
          Search shows and episodes by title or description, or jump to a page.
        </DialogDescription>
        <Command shouldFilter={false} className="bg-popover">
          <CommandInput
            value={query}
            onValueChange={setQuery}
            placeholder="Search shows and episodes…"
            aria-label="Search shows and episodes"
          />
          <CommandList className="max-h-[min(60vh,420px)] px-2 pb-2">
            {trimmed.length === 0 && (
              <>
                <CommandGroup heading="Jump to">
                  <CommandItem value="nav-home" onSelect={() => go("/")}>
                    <Compass className="size-4" />
                    Discover
                    <span className="ml-auto text-xs text-muted-foreground">Home</span>
                  </CommandItem>
                  <CommandItem value="nav-shows" onSelect={() => go("/shows")}>
                    <Library className="size-4" />
                    All shows
                  </CommandItem>
                  <CommandItem value="nav-library" onSelect={() => go("/library")}>
                    <Heart className="size-4" />
                    Your library
                    {!viewer && (
                      <span className="ml-auto text-xs text-muted-foreground">Sign in to sync</span>
                    )}
                  </CommandItem>
                  {viewer?.isUploader && (
                    <>
                      <CommandItem value="nav-upload" onSelect={() => go("/upload")}>
                        <Upload className="size-4" />
                        Publish an episode
                      </CommandItem>
                      <CommandItem value="nav-studio" onSelect={() => go("/studio")}>
                        <Settings2 className="size-4" />
                        Studio
                      </CommandItem>
                    </>
                  )}
                </CommandGroup>
                <div className="mt-2 flex items-center gap-2 rounded-xl bg-surface px-3 py-2.5 text-xs text-muted-foreground">
                  <Search className="size-3.5" aria-hidden="true" />
                  Search across every show and episode by title or description.
                </div>
              </>
            )}

            {showLoading && (
              <div className="flex flex-col gap-1 p-2" role="status" aria-live="polite">
                <span className="sr-only">Searching…</span>
                {[0, 1, 2].map((index) => (
                  <div key={index} className="flex items-center gap-3 rounded-xl p-2">
                    <div className="size-10 animate-pulse rounded-lg bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-2/3 animate-pulse rounded bg-muted" />
                      <div className="h-2.5 w-1/3 animate-pulse rounded bg-muted" />
                    </div>
                    <Loader2
                      className="size-4 animate-spin text-muted-foreground"
                      aria-hidden="true"
                    />
                  </div>
                ))}
              </div>
            )}

            {debouncedQuery.length > 0 && searchQuery.isError && !showLoading && (
              <div
                className="flex flex-col items-center gap-1.5 px-4 py-10 text-center"
                role="alert"
              >
                <SearchX className="size-7 text-muted-foreground" aria-hidden="true" />
                <p className="text-sm font-medium">Search is unavailable right now.</p>
                <p className="text-xs text-muted-foreground">
                  Check your connection and try again.
                </p>
              </div>
            )}

            {debouncedQuery.length > 0 &&
              !showLoading &&
              !searchQuery.isError &&
              results.length === 0 && (
                <div className="flex flex-col items-center gap-1.5 px-4 py-10 text-center">
                  <SearchX className="size-7 text-muted-foreground" aria-hidden="true" />
                  <p className="text-sm font-medium">No results for “{debouncedQuery}”</p>
                  <p className="text-xs text-muted-foreground">
                    Try a different title, topic or keyword.
                  </p>
                </div>
              )}

            {!showLoading && shows.length > 0 && (
              <CommandGroup heading="Shows">
                {shows.map((result) => (
                  <CommandItem
                    key={`show-${result.id}`}
                    value={`show-${result.id}`}
                    onSelect={() => go(`/shows/${result.slug}`)}
                    className="gap-3"
                  >
                    <EpisodeArt src={result.artworkUrl} alt="" className="size-10 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{result.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {result.subtitle}
                      </span>
                    </span>
                    <ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" />
                  </CommandItem>
                ))}
              </CommandGroup>
            )}

            {!showLoading && episodes.length > 0 && (
              <CommandGroup heading="Episodes">
                {episodes.map((result) => (
                  <CommandItem
                    key={`episode-${result.id}`}
                    value={`episode-${result.id}`}
                    onSelect={() => go(`/episodes/${result.slug}`)}
                    className="gap-3"
                  >
                    <EpisodeArt src={result.artworkUrl} alt="" className="size-10 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{result.title}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {result.subtitle}
                      </span>
                    </span>
                    {typeof result.durationSeconds === "number" && result.durationSeconds > 0 && (
                      <span className="flex shrink-0 items-center gap-1 text-xs tabular-nums text-muted-foreground">
                        <Clock3 className="size-3" aria-hidden="true" />
                        {formatDuration(result.durationSeconds)}
                      </span>
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
          <div className="flex items-center justify-between gap-3 border-t bg-surface/60 px-3.5 py-2 text-[11px] text-muted-foreground">
            <span className="hidden items-center gap-1.5 sm:flex">
              <kbd className="rounded border bg-card px-1.5 py-0.5 font-sans">↑</kbd>
              <kbd className="rounded border bg-card px-1.5 py-0.5 font-sans">↓</kbd>
              to navigate
              <kbd className="ml-1.5 rounded border bg-card px-1.5 py-0.5 font-sans">↵</kbd>
              to open
            </span>
            <span className="flex items-center gap-1.5">
              <kbd className="rounded border bg-card px-1.5 py-0.5 font-sans">esc</kbd>
              to close
            </span>
          </div>
        </Command>
      </DialogContent>
    </Dialog>
  )
}
