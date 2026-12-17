import { Link } from "@tanstack/react-router"
import { AudioLines, Heart, Library, Menu, Search, Settings2, Upload } from "lucide-react"
import { useState } from "react"
import { useCommandPalette } from "@/components/command-palette"
import { useViewer } from "@/components/session-context"
import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { UserMenu } from "@/components/user-menu"

const navLinkClass =
  "rounded-full px-3 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
const navActiveClass = "bg-surface text-foreground"

export function SiteHeader() {
  const { openPalette } = useCommandPalette()
  const viewer = useViewer()
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <header className="glass-header sticky top-0 z-30 border-b">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-2 px-4">
        <div className="flex items-center gap-2 md:gap-6">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
            aria-label="Pod home"
          >
            <span className="grid size-9 place-items-center rounded-xl bg-primary text-brand shadow-sm">
              <AudioLines className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-2xl font-bold leading-none tracking-tight">Pod</span>
          </Link>

          <nav aria-label="Primary" className="hidden items-center gap-1 md:flex">
            <Link
              to="/"
              activeOptions={{ exact: true }}
              className={navLinkClass}
              activeProps={{ className: navActiveClass }}
            >
              Discover
            </Link>
            <Link to="/shows" className={navLinkClass} activeProps={{ className: navActiveClass }}>
              Shows
            </Link>
            <Link
              to="/library"
              className={navLinkClass}
              activeProps={{ className: navActiveClass }}
            >
              Library
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={openPalette}
            className="mr-1 hidden h-9 w-52 items-center gap-2 rounded-full border bg-surface/70 px-3 text-sm text-muted-foreground transition-colors hover:border-ring/50 hover:text-foreground lg:flex xl:w-64"
            aria-label="Search podcasts (Command or Control + K)"
          >
            <Search className="size-4 shrink-0" aria-hidden="true" />
            <span className="flex-1 truncate text-left">Search podcasts…</span>
            <kbd className="rounded border bg-card px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              ⌘K
            </kbd>
          </button>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full lg:hidden"
            onClick={openPalette}
            aria-label="Search podcasts"
          >
            <Search className="size-[18px]" />
          </Button>

          {viewer?.isUploader && (
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="hidden rounded-full xl:inline-flex"
            >
              <Link to="/upload">
                <Upload className="size-4" />
                Publish
              </Link>
            </Button>
          )}
          <ThemeToggle />
          <div className="hidden sm:block">
            <UserMenu />
          </div>

          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full md:hidden"
                aria-label="Open menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] p-6">
              <SheetTitle className="font-display text-2xl">Menu</SheetTitle>
              <SheetDescription className="sr-only">Navigation and account links</SheetDescription>
              <nav aria-label="Mobile" className="mt-6 flex flex-col gap-1">
                <MobileLink
                  to="/"
                  icon={Library}
                  label="Discover"
                  onNavigate={() => setMobileOpen(false)}
                />
                <MobileLink
                  to="/shows"
                  icon={AudioLines}
                  label="All shows"
                  onNavigate={() => setMobileOpen(false)}
                />
                <MobileLink
                  to="/library"
                  icon={Heart}
                  label="Your library"
                  onNavigate={() => setMobileOpen(false)}
                />
                {viewer?.isUploader && (
                  <>
                    <MobileLink
                      to="/upload"
                      icon={Upload}
                      label="Publish an episode"
                      onNavigate={() => setMobileOpen(false)}
                    />
                    <MobileLink
                      to="/studio"
                      icon={Settings2}
                      label="Studio"
                      onNavigate={() => setMobileOpen(false)}
                    />
                  </>
                )}
              </nav>
              <div className="mt-6 border-t pt-6">
                {viewer ? (
                  <div className="space-y-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold">{viewer.name}</p>
                      <p className="truncate text-xs text-muted-foreground">{viewer.email}</p>
                    </div>
                    <UserMenu />
                  </div>
                ) : (
                  <Button asChild className="w-full rounded-full">
                    <Link to="/login" onClick={() => setMobileOpen(false)}>
                      Sign in
                    </Link>
                  </Button>
                )}
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}

function MobileLink({
  to,
  icon: Icon,
  label,
  onNavigate,
}: {
  to: string
  icon: typeof Library
  label: string
  onNavigate: () => void
}) {
  return (
    <Link
      to={to}
      onClick={onNavigate}
      className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-base font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
      activeProps={{ className: "bg-surface text-foreground" }}
    >
      <Icon className="size-5" aria-hidden="true" />
      {label}
    </Link>
  )
}
