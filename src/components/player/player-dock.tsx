import { Link } from "@tanstack/react-router"
import {
  AlertCircle,
  ChevronUp,
  ListMusic,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Volume1,
  Volume2,
  VolumeX,
} from "lucide-react"
import { EpisodeArt } from "@/components/episode-art"
import { usePlayer } from "@/components/player/player-context"
import { SeekBar } from "@/components/player/seek-bar"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { formatDuration } from "@/lib/format"
import { PLAYBACK_RATES } from "@/lib/player-utils"

export function PlayerDock() {
  const {
    current,
    queue,
    isPlaying,
    loading,
    currentTime,
    duration,
    buffered,
    volume,
    muted,
    rate,
    error,
    togglePlay,
    seekTo,
    skipBy,
    setRate,
    setVolume,
    toggleMute,
    setExpanded,
  } = usePlayer()

  if (!current) return null
  const total = duration || current.durationSeconds || 0
  const playedPercent = total > 0 ? Math.min(100, (currentTime / total) * 100) : 0
  const bufferedPercent =
    total > 0 ? Math.min(100, (Math.max(buffered, currentTime) / total) * 100) : 0
  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-0 pb-0 sm:px-4 sm:pb-4">
      <section
        aria-label="Audio player"
        className="pointer-events-auto relative mx-auto max-w-6xl overflow-hidden border-t bg-card/95 shadow-[0_-8px_30px_rgb(0_0_0/0.12)] backdrop-blur-xl sm:rounded-2xl sm:border sm:shadow-2xl"
      >
        {/* Mobile compact mini player */}
        <div className="md:hidden">
          <div className="relative h-1 w-full bg-muted" aria-hidden="true">
            <div
              className="absolute inset-y-0 left-0 bg-foreground/20"
              style={{ width: `${bufferedPercent}%` }}
            />
            <div
              className="absolute inset-y-0 left-0 bg-brand"
              style={{ width: `${playedPercent}%` }}
            />
          </div>
          <div className="flex items-center gap-3 px-3 py-2.5">
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-3 text-left"
              onClick={() => setExpanded(true)}
              aria-label="Open full player"
            >
              <EpisodeArt
                src={current.artworkUrl}
                alt=""
                className="size-11 rounded-lg shadow-sm"
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold leading-tight">
                  {current.title}
                </span>
                <span className="block truncate text-xs text-muted-foreground">
                  {error ? "Playback error" : current.showTitle}
                </span>
              </span>
            </button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="grid size-11 shrink-0 place-items-center rounded-full bg-brand text-brand-foreground shadow-md active:scale-95"
            >
              {loading && isPlaying ? (
                <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : isPlaying ? (
                <Pause className="size-5 fill-current" />
              ) : (
                <Play className="size-5 translate-x-0.5 fill-current" />
              )}
            </button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setExpanded(true)}
              aria-label="Expand player and queue"
              className="shrink-0 rounded-full"
            >
              <ChevronUp className="size-5" />
            </Button>
          </div>
        </div>

        {/* Desktop dock */}
        <div className="hidden md:block">
          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 border-b border-destructive/20 bg-destructive/10 px-4 py-2 text-sm text-destructive"
            >
              <AlertCircle className="size-4 shrink-0" aria-hidden="true" />
              <span className="flex-1">{error}</span>
            </div>
          )}
          <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_minmax(0,1fr)] items-center gap-4 px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <Link
                to="/episodes/$slug"
                params={{ slug: current.slug }}
                className="shrink-0 rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={`Open ${current.title}`}
              >
                <EpisodeArt
                  src={current.artworkUrl}
                  alt=""
                  className="size-14 rounded-xl shadow-sm"
                />
              </Link>
              <div className="min-w-0">
                <Link
                  to="/episodes/$slug"
                  params={{ slug: current.slug }}
                  className="block truncate text-sm font-semibold hover:underline"
                >
                  {current.title}
                </Link>
                <Link
                  to="/shows/$slug"
                  params={{ slug: current.showSlug }}
                  className="block truncate text-xs text-muted-foreground hover:text-foreground hover:underline"
                >
                  {current.showTitle}
                </Link>
              </div>
            </div>

            <div className="flex flex-col items-center gap-1">
              <div className="flex items-center gap-3">
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative rounded-full"
                  onClick={() => skipBy(-15)}
                  aria-label="Skip back 15 seconds"
                >
                  <RotateCcw className="size-5" />
                  <span className="pointer-events-none absolute text-[8px] font-bold">15</span>
                </Button>
                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pause" : "Play"}
                  className="grid size-11 place-items-center rounded-full bg-brand text-brand-foreground shadow-md shadow-brand/25 transition-transform active:scale-95"
                >
                  {loading && isPlaying ? (
                    <span className="size-5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  ) : isPlaying ? (
                    <Pause className="size-5 fill-current" />
                  ) : (
                    <Play className="size-5 translate-x-0.5 fill-current" />
                  )}
                </button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="relative rounded-full"
                  onClick={() => skipBy(30)}
                  aria-label="Skip forward 30 seconds"
                >
                  <RotateCw className="size-5" />
                  <span className="pointer-events-none absolute text-[8px] font-bold">30</span>
                </Button>
              </div>
              <div className="flex w-full items-center gap-2">
                <span className="w-10 text-right text-[11px] tabular-nums text-muted-foreground">
                  {formatDuration(currentTime)}
                </span>
                <SeekBar
                  value={currentTime}
                  max={total}
                  buffered={buffered}
                  onSeek={seekTo}
                  ariaLabel="Seek"
                  className="flex-1"
                />
                <span className="w-10 text-[11px] tabular-nums text-muted-foreground">
                  {formatDuration(total)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="rounded-full"
                onClick={toggleMute}
                aria-label={muted ? "Unmute" : "Mute"}
              >
                <VolumeIcon className="size-4" />
              </Button>
              <div className="w-20">
                <SeekBar
                  value={muted ? 0 : volume * 100}
                  max={100}
                  onSeek={(value) => setVolume(value / 100)}
                  ariaLabel="Volume"
                />
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="w-12 px-1 text-xs font-semibold tabular-nums"
                    aria-label="Playback speed"
                  >
                    {rate}×
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {PLAYBACK_RATES.map((option) => (
                    <DropdownMenuItem key={option} onClick={() => setRate(option)}>
                      {option}×{Math.abs(rate - option) < 0.01 ? " ✓" : ""}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="ghost"
                size="icon"
                className="relative rounded-full"
                onClick={() => setExpanded(true)}
                aria-label={`Open player and Up Next (${queue.length} queued)`}
              >
                <ListMusic className="size-4" />
                {queue.length > 0 && (
                  <span className="absolute -right-0.5 -top-0.5 grid min-w-4 place-items-center rounded-full bg-brand px-1 text-[10px] font-bold text-brand-foreground">
                    {queue.length}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
