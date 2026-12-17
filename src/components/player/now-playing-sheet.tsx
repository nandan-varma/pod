import { Link } from "@tanstack/react-router"
import {
  AlertCircle,
  ChevronDown,
  ListMusic,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Trash2,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from "lucide-react"
import { useState } from "react"
import { EpisodeArt } from "@/components/episode-art"
import { usePlayer } from "@/components/player/player-context"
import { SeekBar } from "@/components/player/seek-bar"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { formatDuration } from "@/lib/format"
import { PLAYBACK_RATES } from "@/lib/player-utils"

export function NowPlayingSheet() {
  const player = usePlayer()
  const {
    current,
    queue,
    expanded,
    setExpanded,
    isPlaying,
    loading,
    currentTime,
    duration,
    buffered,
    rate,
    error,
    togglePlay,
    seekTo,
    skipBy,
    setRate,
    volume,
    muted,
    setVolume,
    toggleMute,
    playEpisode,
    removeFromQueue,
    clearQueue,
    playNext,
  } = player
  const [volumeOpen, setVolumeOpen] = useState(false)

  if (!current) return null

  const VolumeIcon = muted || volume === 0 ? VolumeX : volume < 0.5 ? Volume1 : Volume2

  return (
    <Dialog open={expanded} onOpenChange={setExpanded}>
      <DialogContent
        showCloseButton={false}
        className="inset-0 top-0 left-0 flex h-dvh w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-y-auto rounded-none border-0 bg-background p-0 data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom sm:inset-auto sm:top-4 sm:right-4 sm:bottom-4 sm:left-auto sm:h-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[420px] sm:rounded-3xl sm:border sm:shadow-2xl"
      >
        <div className="flex items-center justify-between px-5 pt-4">
          <DialogTitle className="text-sm font-medium text-muted-foreground">
            Now playing
          </DialogTitle>
          <DialogDescription className="sr-only">
            Full player with playback controls and your Up Next queue.
          </DialogDescription>
          <Button
            variant="ghost"
            size="icon"
            className="rounded-full"
            onClick={() => setExpanded(false)}
            aria-label="Close player"
          >
            <ChevronDown className="size-5" />
          </Button>
        </div>

        <div className="flex flex-1 flex-col gap-5 px-5 pb-6 pt-3">
          <div className="mx-auto w-full max-w-[300px]">
            <EpisodeArt
              src={current.artworkUrl}
              alt={`${current.showTitle} cover`}
              className="w-full rounded-3xl shadow-2xl ring-1 ring-black/10"
              priority
            />
          </div>

          <div className="min-w-0 text-center">
            <Link
              to="/episodes/$slug"
              params={{ slug: current.slug }}
              onClick={() => setExpanded(false)}
              className="font-display line-clamp-2 text-2xl font-semibold leading-tight hover:underline"
            >
              {current.title}
            </Link>
            <Link
              to="/shows/$slug"
              params={{ slug: current.showSlug }}
              onClick={() => setExpanded(false)}
              className="mt-1 inline-block text-sm text-muted-foreground hover:text-foreground hover:underline"
            >
              {current.showTitle}
            </Link>
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <SeekBar
              value={currentTime}
              max={duration || current.durationSeconds || 0}
              buffered={buffered}
              onSeek={seekTo}
              ariaLabel="Seek"
              size="lg"
            />
            <div className="mt-1 flex justify-between text-xs tabular-nums text-muted-foreground">
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration || current.durationSeconds || 0)}</span>
            </div>
          </div>

          <div className="flex items-center justify-center gap-6">
            <Button
              variant="ghost"
              size="icon"
              className="pos-rel size-12 rounded-full"
              onClick={() => skipBy(-15)}
              aria-label="Skip back 15 seconds"
            >
              <RotateCcw className="size-6" />
              <span className="pointer-events-none absolute text-[9px] font-bold">15</span>
            </Button>
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? "Pause" : "Play"}
              className="grid size-16 place-items-center rounded-full bg-brand text-brand-foreground shadow-xl shadow-brand/30 transition-transform active:scale-95"
            >
              {loading && isPlaying ? (
                <span className="size-6 animate-spin rounded-full border-2 border-current border-t-transparent" />
              ) : isPlaying ? (
                <Pause className="size-7 fill-current" />
              ) : (
                <Play className="size-7 translate-x-0.5 fill-current" />
              )}
            </button>
            <Button
              variant="ghost"
              size="icon"
              className="relative size-12 rounded-full"
              onClick={() => skipBy(30)}
              aria-label="Skip forward 30 seconds"
            >
              <RotateCw className="size-6" />
              <span className="pointer-events-none absolute text-[9px] font-bold">30</span>
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {PLAYBACK_RATES.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setRate(option)}
                aria-pressed={Math.abs(rate - option) < 0.01}
                className={
                  Math.abs(rate - option) < 0.01
                    ? "rounded-full bg-primary px-3 py-1 text-xs font-semibold text-primary-foreground"
                    : "rounded-full bg-muted px-3 py-1 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
                }
              >
                {option}×
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              className="rounded-full"
              onClick={toggleMute}
              aria-label={muted ? "Unmute" : "Mute"}
            >
              <VolumeIcon className="size-5" />
            </Button>
            <SeekBar
              value={muted ? 0 : volume * 100}
              max={100}
              onSeek={(value) => setVolume(value / 100)}
              ariaLabel="Volume"
              showThumb
            />
            <Button
              variant="ghost"
              size="sm"
              className="w-12 tabular-nums"
              onClick={() => setVolumeOpen((open) => !open)}
              aria-label="Toggle volume slider on small screens"
            >
              {Math.round((muted ? 0 : volume) * 100)}%
            </Button>
          </div>

          <div className="rounded-2xl border bg-surface/60 p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <h3 className="flex items-center gap-2 text-sm font-semibold">
                <ListMusic className="size-4 text-brand" aria-hidden="true" />
                Up Next
                {queue.length > 0 && (
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {queue.length}
                  </span>
                )}
              </h3>
              <div className="flex items-center gap-1">
                {queue.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={clearQueue}
                    className="h-7 px-2 text-xs"
                  >
                    Clear
                  </Button>
                )}
                {queue.length > 0 && (
                  <Button variant="ghost" size="sm" onClick={playNext} className="h-7 px-2 text-xs">
                    Play next
                  </Button>
                )}
              </div>
            </div>
            {queue.length === 0 ? (
              <p className="px-1 py-4 text-center text-sm text-muted-foreground">
                Nothing queued. Tap the + on any episode to line it up here.
              </p>
            ) : (
              <ul className="space-y-1">
                {queue.map((episode) => (
                  <li
                    key={episode.id}
                    className="group flex items-center gap-2 rounded-xl p-1.5 hover:bg-card"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        removeFromQueue(episode.id)
                        playEpisode(episode)
                      }}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      aria-label={`Play ${episode.title} next`}
                    >
                      <EpisodeArt src={episode.artworkUrl} alt="" className="size-10 rounded-lg" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{episode.title}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {episode.showTitle} · {formatDuration(episode.durationSeconds)}
                        </span>
                      </span>
                    </button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8 shrink-0 rounded-full text-muted-foreground hover:text-destructive"
                      onClick={() => removeFromQueue(episode.id)}
                      aria-label={`Remove ${episode.title} from Up Next`}
                    >
                      <X className="size-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {volumeOpen && (
            <div className="flex items-center gap-3 sm:hidden">
              <Trash2 className="hidden" aria-hidden="true" />
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
