import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react"
import { toast } from "sonner"
import { useViewer } from "@/components/session-context"
import {
  clamp,
  nextPlaybackRate,
  PLAYBACK_RATES,
  pickNewerProgress,
  QUEUE_STORAGE_KEY,
  readLocalProgress,
  resumePositionFor,
  type StoredProgress,
  writeLocalProgress,
} from "@/lib/player-utils"
import type { EpisodeSummary } from "@/lib/types"
import { addToQueueFn, clearQueueFn, getQueueFn, removeFromQueueFn } from "@/server/functions"

interface PlayerContextValue {
  current: EpisodeSummary | null
  queue: EpisodeSummary[]
  isPlaying: boolean
  loading: boolean
  currentTime: number
  duration: number
  buffered: number
  volume: number
  muted: boolean
  rate: number
  expanded: boolean
  error: string | null
  playEpisode: (
    episode: EpisodeSummary,
    options?: { autoplay?: boolean; queue?: EpisodeSummary[] },
  ) => void
  togglePlay: () => void
  seekTo: (seconds: number) => void
  skipBy: (deltaSeconds: number) => void
  setRate: (rate: number) => void
  cycleRate: (direction: 1 | -1) => void
  setVolume: (volume: number) => void
  toggleMute: () => void
  addToQueue: (episode: EpisodeSummary) => void
  removeFromQueue: (episodeId: number) => void
  clearQueue: () => void
  playNext: () => void
  setExpanded: (expanded: boolean) => void
  isCurrent: (episodeId: number) => boolean
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

const AUDIO_ERROR_MESSAGE =
  "This episode's audio couldn't be loaded. The publisher's link may be unavailable or offline."

function readLocalQueue(): EpisodeSummary[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(QUEUE_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as EpisodeSummary[]) : []
  } catch {
    return []
  }
}

function writeLocalQueue(queue: EpisodeSummary[]) {
  try {
    window.localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue))
  } catch {
    // ignore storage failures
  }
}

function readStoredNumber(key: string, fallback: number): number {
  try {
    const raw = window.localStorage.getItem(key)
    if (raw === null) return fallback
    const value = Number(raw)
    return Number.isFinite(value) ? value : fallback
  } catch {
    return fallback
  }
}

function storeNumber(key: string, value: number) {
  try {
    window.localStorage.setItem(key, String(value))
  } catch {
    // ignore
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const viewer = useViewer()
  const viewerRef = useRef(viewer)
  viewerRef.current = viewer

  const audioRef = useRef<HTMLAudioElement | null>(null)
  const currentRef = useRef<EpisodeSummary | null>(null)
  const queueRef = useRef<EpisodeSummary[]>([])
  const pendingSeekRef = useRef<number | null>(null)
  const lastLocalSaveRef = useRef(0)
  const lastServerSyncRef = useRef(0)
  const lastPositionRef = useRef(0)
  const endedRef = useRef(false)

  const [current, setCurrent] = useState<EpisodeSummary | null>(null)
  const [queue, setQueue] = useState<EpisodeSummary[]>([])
  const [isPlaying, setIsPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [buffered, setBuffered] = useState(0)
  const [volume, setVolumeState] = useState(1)
  const [muted, setMuted] = useState(false)
  const [rate, setRateState] = useState(1)
  const [expanded, setExpanded] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const durationRef = useRef(0)
  durationRef.current = duration

  const updateQueue = useCallback((updater: (previous: EpisodeSummary[]) => EpisodeSummary[]) => {
    setQueue((previous) => {
      const next = updater(previous)
      queueRef.current = next
      writeLocalQueue(next)
      return next
    })
  }, [])

  const syncProgressToServer = useCallback(
    (
      episode: EpisodeSummary,
      positionSeconds: number,
      durationSeconds: number,
      completed: boolean,
    ) => {
      if (!viewerRef.current) return
      void fetch("/api/progress", {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        keepalive: true,
        body: JSON.stringify({
          episodeId: episode.id,
          positionSeconds: Math.max(0, positionSeconds),
          durationSeconds: Math.max(0, durationSeconds),
          completed,
        }),
      }).catch(() => undefined)
    },
    [],
  )

  const persistProgress = useCallback(
    (
      episode: EpisodeSummary | null,
      positionSeconds: number,
      durationSeconds: number,
      completed: boolean,
      options: { syncServer?: boolean } = {},
    ) => {
      if (!episode) return
      const now = Date.now()
      const progress: StoredProgress = {
        positionSeconds,
        durationSeconds,
        completed,
        updatedAt: now,
      }
      writeLocalProgress(episode.id, progress)
      lastLocalSaveRef.current = now
      if (options.syncServer) {
        lastServerSyncRef.current = now
        syncProgressToServer(episode, positionSeconds, durationSeconds, completed)
      }
    },
    [syncProgressToServer],
  )

  // Restore the queue: guests from localStorage, signed-in listeners from D1.
  useEffect(() => {
    if (!viewer) {
      const local = readLocalQueue()
      queueRef.current = local
      setQueue(local)
      return
    }
    let cancelled = false
    getQueueFn()
      .then((items) => {
        if (cancelled) return
        const list = items.map((item) => item as EpisodeSummary)
        queueRef.current = list
        setQueue(list)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [viewer])

  // Restore volume / speed preferences.
  useEffect(() => {
    const storedVolume = clamp(readStoredNumber("pod-volume", 1), 0, 1)
    const storedRate = readStoredNumber("pod-rate", 1)
    setVolumeState(storedVolume)
    setRateState(
      PLAYBACK_RATES.includes(storedRate as (typeof PLAYBACK_RATES)[number]) ? storedRate : 1,
    )
  }, [])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = volume
    audio.muted = muted
  }, [volume, muted])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.playbackRate = rate
    try {
      if (
        navigator.mediaSession &&
        "setPositionState" in navigator.mediaSession &&
        durationRef.current > 0
      ) {
        navigator.mediaSession.setPositionState({
          duration: durationRef.current,
          playbackRate: rate,
          position: Math.min(audio.currentTime, durationRef.current),
        })
      }
    } catch {
      // position state is best-effort
    }
  }, [rate])

  const playNext = useCallback(() => {
    const [next, ...rest] = queueRef.current
    queueRef.current = rest
    setQueue(rest)
    writeLocalQueue(rest)
    if (viewerRef.current && next) {
      void removeFromQueueFn({ data: { episodeId: next.id } }).catch(() => undefined)
    }
    if (!next) {
      setIsPlaying(false)
      return
    }
    const audio = audioRef.current
    const episode = next
    endedRef.current = false
    setError(null)
    setLoading(true)
    setCurrent(episode)
    currentRef.current = episode
    setCurrentTime(0)
    setDuration(episode.durationSeconds || 0)
    setBuffered(0)
    pendingSeekRef.current = resumePositionFor(readLocalProgress(episode.id))
    if (audio) {
      audio.src = episode.audioUrl
      audio.load()
      void audio.play().catch((playError: DOMException) => {
        if (playError.name !== "AbortError") {
          setLoading(false)
          setIsPlaying(false)
          setError(AUDIO_ERROR_MESSAGE)
        }
      })
    }
  }, [])

  const playEpisode = useCallback<PlayerContextValue["playEpisode"]>(
    (episode, options) => {
      const audio = audioRef.current
      if (!audio) return
      if (options?.queue) updateQueue(() => options.queue ?? [])
      if (currentRef.current?.id === episode.id) {
        if (audio.paused) {
          void audio.play().catch((playError: DOMException) => {
            if (playError.name !== "AbortError") setError(AUDIO_ERROR_MESSAGE)
          })
        } else {
          audio.pause()
        }
        return
      }
      // Flush progress for the episode we are leaving.
      const leaving = currentRef.current
      if (leaving) {
        persistProgress(
          leaving,
          audio.currentTime,
          audio.duration || leaving.durationSeconds,
          endedRef.current,
          { syncServer: Boolean(viewerRef.current) },
        )
      }
      endedRef.current = false
      setError(null)
      setLoading(true)
      setCurrent(episode)
      currentRef.current = episode
      setCurrentTime(0)
      setDuration(episode.durationSeconds || 0)
      setBuffered(0)

      const local = readLocalProgress(episode.id)
      pendingSeekRef.current = local ? resumePositionFor(local) : 0
      audio.src = episode.audioUrl
      audio.load()

      if (viewerRef.current) {
        void fetch(`/api/progress?episodeId=${episode.id}`, { credentials: "same-origin" })
          .then(async (response) =>
            response.ok ? ((await response.json()) as { progress: StoredProgress | null }) : null,
          )
          .then((payload) => {
            if (!payload?.progress || currentRef.current?.id !== episode.id) return
            const newer = pickNewerProgress(readLocalProgress(episode.id), payload.progress)
            const resume = newer
              ? resumePositionFor(newer, payload.progress.durationSeconds || undefined)
              : 0
            if (resume > 0) {
              audio.currentTime = resume
              setCurrentTime(resume)
            }
          })
          .catch(() => undefined)
      }

      if (options?.autoplay !== false) {
        void audio.play().catch((playError: DOMException) => {
          if (playError.name !== "AbortError") {
            setLoading(false)
            setIsPlaying(false)
            setError(AUDIO_ERROR_MESSAGE)
          }
        })
      }
    },
    [persistProgress, updateQueue],
  )

  const togglePlay = useCallback(() => {
    const audio = audioRef.current
    const episode = currentRef.current
    if (!audio || !episode) {
      const next = queueRef.current[0]
      if (next) playNext()
      return
    }
    if (audio.paused) {
      setError(null)
      void audio.play().catch((playError: DOMException) => {
        if (playError.name !== "AbortError") setError(AUDIO_ERROR_MESSAGE)
      })
    } else {
      audio.pause()
    }
  }, [playNext])

  const seekTo = useCallback((seconds: number) => {
    const audio = audioRef.current
    if (!audio || !currentRef.current) return
    const max =
      audio.duration && Number.isFinite(audio.duration) ? audio.duration : durationRef.current
    const next = clamp(seconds, 0, Math.max(max, 0))
    if (max > 0) audio.currentTime = next
    setCurrentTime(next)
  }, [])

  const skipBy = useCallback(
    (deltaSeconds: number) => {
      const audio = audioRef.current
      if (!audio) return
      seekTo(audio.currentTime + deltaSeconds)
    },
    [seekTo],
  )

  const setRate = useCallback((nextRate: number) => {
    setRateState(nextRate)
    storeNumber("pod-rate", nextRate)
  }, [])

  const cycleRate = useCallback((direction: 1 | -1) => {
    setRateState((previous) => {
      const next = nextPlaybackRate(previous, direction)
      storeNumber("pod-rate", next)
      return next
    })
  }, [])

  const setVolume = useCallback((nextVolume: number) => {
    const next = clamp(nextVolume, 0, 1)
    setVolumeState(next)
    if (next > 0) setMuted(false)
    storeNumber("pod-volume", next)
  }, [])

  const toggleMute = useCallback(() => setMuted((previous) => !previous), [])

  const addToQueue = useCallback(
    (episode: EpisodeSummary) => {
      if (queueRef.current.some((item) => item.id === episode.id)) {
        toast.message("Already in Up Next", { description: episode.title })
        return
      }
      updateQueue((previous) => [...previous, episode])
      if (viewerRef.current) {
        void addToQueueFn({ data: { episodeId: episode.id } }).catch(() => {
          toast.error("Couldn't sync your queue. Please try again.")
        })
      }
      toast.success("Added to Up Next", { description: episode.title })
    },
    [updateQueue],
  )

  const removeFromQueue = useCallback(
    (episodeId: number) => {
      updateQueue((previous) => previous.filter((item) => item.id !== episodeId))
      if (viewerRef.current) {
        void removeFromQueueFn({ data: { episodeId } }).catch(() => undefined)
      }
    },
    [updateQueue],
  )

  const clearQueue = useCallback(() => {
    updateQueue(() => [])
    if (viewerRef.current) {
      void clearQueueFn().catch(() => undefined)
    }
  }, [updateQueue])

  const isCurrent = useCallback((episodeId: number) => currentRef.current?.id === episodeId, [])

  // Audio element events.
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = clamp(readStoredNumber("pod-volume", 1), 0, 1)

    const applyPendingSeek = () => {
      const pending = pendingSeekRef.current
      if (pending === null || pending <= 0) return
      const max = Number.isFinite(audio.duration) ? audio.duration : 0
      if (max <= 0) return
      audio.currentTime = clamp(pending, 0, Math.max(max - 1, 0))
      pendingSeekRef.current = null
    }

    const onLoadedMetadata = () => {
      const realDuration = Number.isFinite(audio.duration) ? audio.duration : 0
      if (realDuration > 0) setDuration(realDuration)
      applyPendingSeek()
    }
    const onCanPlay = () => {
      setLoading(false)
      applyPendingSeek()
    }
    const onPlay = () => {
      setIsPlaying(true)
      setLoading(false)
    }
    const onPause = () => {
      setIsPlaying(false)
      const episode = currentRef.current
      if (episode && !endedRef.current) {
        persistProgress(episode, audio.currentTime, audio.duration || durationRef.current, false, {
          syncServer: Boolean(viewerRef.current),
        })
      }
    }
    const onWaiting = () => setLoading(true)
    const onPlaying = () => setLoading(false)
    const onTimeUpdate = () => {
      const time = audio.currentTime
      setCurrentTime(time)
      lastPositionRef.current = time
      const episode = currentRef.current
      if (!episode) return
      const total =
        audio.duration && Number.isFinite(audio.duration) ? audio.duration : durationRef.current
      const now = Date.now()
      if (now - lastLocalSaveRef.current > 4000) {
        writeLocalProgress(episode.id, {
          positionSeconds: time,
          durationSeconds: Number.isFinite(total) ? total : 0,
          completed: false,
          updatedAt: now,
        })
        lastLocalSaveRef.current = now
      }
      if (viewerRef.current && now - lastServerSyncRef.current > 10_000) {
        lastServerSyncRef.current = now
        syncProgressToServer(episode, time, Number.isFinite(total) ? total : 0, false)
      }
      try {
        if (navigator.mediaSession && "setPositionState" in navigator.mediaSession && total > 0) {
          navigator.mediaSession.setPositionState({
            duration: total,
            playbackRate: audio.playbackRate,
            position: Math.min(time, total),
          })
        }
      } catch {
        // ignore
      }
    }
    const onProgress = () => {
      let end = 0
      for (let index = 0; index < audio.buffered.length; index++) {
        if (audio.buffered.start(index) <= audio.currentTime + 0.5) {
          end = Math.max(end, audio.buffered.end(index))
        }
      }
      setBuffered(end)
    }
    const onEnded = () => {
      const episode = currentRef.current
      endedRef.current = true
      setIsPlaying(false)
      if (episode) {
        persistProgress(episode, durationRef.current, durationRef.current, true, {
          syncServer: Boolean(viewerRef.current),
        })
      }
      playNext()
    }
    const onError = () => {
      if (!currentRef.current) return
      setLoading(false)
      setIsPlaying(false)
      setError(AUDIO_ERROR_MESSAGE)
    }

    audio.addEventListener("loadedmetadata", onLoadedMetadata)
    audio.addEventListener("durationchange", onLoadedMetadata)
    audio.addEventListener("canplay", onCanPlay)
    audio.addEventListener("play", onPlay)
    audio.addEventListener("playing", onPlaying)
    audio.addEventListener("pause", onPause)
    audio.addEventListener("waiting", onWaiting)
    audio.addEventListener("timeupdate", onTimeUpdate)
    audio.addEventListener("progress", onProgress)
    audio.addEventListener("ended", onEnded)
    audio.addEventListener("error", onError)
    return () => {
      audio.removeEventListener("loadedmetadata", onLoadedMetadata)
      audio.removeEventListener("durationchange", onLoadedMetadata)
      audio.removeEventListener("canplay", onCanPlay)
      audio.removeEventListener("play", onPlay)
      audio.removeEventListener("playing", onPlaying)
      audio.removeEventListener("pause", onPause)
      audio.removeEventListener("waiting", onWaiting)
      audio.removeEventListener("timeupdate", onTimeUpdate)
      audio.removeEventListener("progress", onProgress)
      audio.removeEventListener("ended", onEnded)
      audio.removeEventListener("error", onError)
    }
  }, [persistProgress, playNext, syncProgressToServer])

  // Flush progress when the page is hidden or unloaded.
  useEffect(() => {
    const flush = () => {
      const audio = audioRef.current
      const episode = currentRef.current
      if (!audio || !episode) return
      persistProgress(
        episode,
        audio.currentTime,
        audio.duration && Number.isFinite(audio.duration) ? audio.duration : durationRef.current,
        endedRef.current,
        { syncServer: Boolean(viewerRef.current) },
      )
    }
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush()
    }
    window.addEventListener("pagehide", flush)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      window.removeEventListener("pagehide", flush)
      document.removeEventListener("visibilitychange", onVisibility)
    }
  }, [persistProgress])

  // Media Session metadata + hardware/lock-screen controls.
  useEffect(() => {
    if (!("mediaSession" in navigator)) return
    const session = navigator.mediaSession
    const setHandler = (action: MediaSessionAction, handler: MediaSessionActionHandler | null) => {
      try {
        session.setActionHandler(action, handler)
      } catch {
        // action not supported by this browser
      }
    }
    setHandler("play", () => togglePlay())
    setHandler("pause", () => {
      audioRef.current?.pause()
    })
    setHandler("seekbackward", (details) => skipBy(-(details.seekOffset ?? 15)))
    setHandler("seekforward", (details) => skipBy(details.seekOffset ?? 30))
    setHandler("seekto", (details) => {
      if (typeof details.seekTime === "number") seekTo(details.seekTime)
    })
    setHandler("nexttrack", () => playNext())
    return () => {
      for (const action of [
        "play",
        "pause",
        "seekbackward",
        "seekforward",
        "seekto",
        "nexttrack",
      ] as const) {
        setHandler(action, null)
      }
    }
  }, [playNext, seekTo, skipBy, togglePlay])

  useEffect(() => {
    if (!("mediaSession" in navigator)) return
    if (!current) {
      navigator.mediaSession.metadata = null
      navigator.mediaSession.playbackState = "none"
      return
    }
    const artworkSrc = current.artworkUrl
      ? new URL(current.artworkUrl, window.location.origin).toString()
      : undefined
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.showTitle,
      album: "Pod",
      artwork: artworkSrc ? [{ src: artworkSrc, sizes: "512x512", type: "image/jpeg" }] : [],
    })
  }, [current])

  useEffect(() => {
    if (!("mediaSession" in navigator)) return
    navigator.mediaSession.playbackState = current ? (isPlaying ? "playing" : "paused") : "none"
  }, [current, isPlaying])

  // Keyboard shortcuts: Space/K play-pause, arrows seek, J/L ±15s, M mute, [ ] speed.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.closest("input, textarea, select, [contenteditable='true']") ||
          target.getAttribute("role") === "combobox" ||
          target.closest("[data-command-palette]"))
      ) {
        return
      }
      const key = event.key
      const lower = key.toLowerCase()
      if (key === " " || lower === "k") {
        if (!currentRef.current) return
        if (
          key === " " &&
          target &&
          target.closest("button, a, [role='button'], [role='menuitem']")
        )
          return
        event.preventDefault()
        togglePlay()
      } else if (key === "ArrowLeft") {
        if (!currentRef.current) return
        event.preventDefault()
        skipBy(event.shiftKey ? -15 : -5)
      } else if (key === "ArrowRight") {
        if (!currentRef.current) return
        event.preventDefault()
        skipBy(event.shiftKey ? 15 : 5)
      } else if (lower === "j") {
        if (!currentRef.current) return
        skipBy(-15)
      } else if (lower === "l") {
        if (!currentRef.current) return
        skipBy(15)
      } else if (lower === "m") {
        if (!currentRef.current) return
        toggleMute()
      } else if (key === "]" || key === "[") {
        if (!currentRef.current) return
        cycleRate(key === "]" ? 1 : -1)
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [cycleRate, skipBy, toggleMute, togglePlay])

  const value = useMemo<PlayerContextValue>(
    () => ({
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
      expanded,
      error,
      playEpisode,
      togglePlay,
      seekTo,
      skipBy,
      setRate,
      cycleRate,
      setVolume,
      toggleMute,
      addToQueue,
      removeFromQueue,
      clearQueue,
      playNext,
      setExpanded,
      isCurrent,
    }),
    [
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
      expanded,
      error,
      playEpisode,
      togglePlay,
      seekTo,
      skipBy,
      setRate,
      cycleRate,
      setVolume,
      toggleMute,
      addToQueue,
      removeFromQueue,
      clearQueue,
      playNext,
      isCurrent,
    ],
  )

  return (
    <PlayerContext.Provider value={value}>
      {children}
      {/* biome-ignore lint/a11y/useMediaCaption: podcasts are spoken-word audio with no caption track */}
      <audio ref={audioRef} preload="metadata" className="hidden" data-testid="pod-audio" />
    </PlayerContext.Provider>
  )
}

export function usePlayer(): PlayerContextValue {
  const context = useContext(PlayerContext)
  if (!context) throw new Error("usePlayer must be used within PlayerProvider")
  return context
}
