export const PLAYBACK_RATES = [0.75, 1, 1.25, 1.5, 1.75, 2] as const

export interface StoredProgress {
  positionSeconds: number
  durationSeconds: number
  completed: boolean
  updatedAt: number
}

export const PROGRESS_STORAGE_PREFIX = "pod-progress:"

export function progressKey(episodeId: number): string {
  return `${PROGRESS_STORAGE_PREFIX}${episodeId}`
}

export function nextPlaybackRate(current: number, direction: 1 | -1): number {
  const index = PLAYBACK_RATES.findIndex((rate) => Math.abs(rate - current) < 0.01)
  const base = index === -1 ? PLAYBACK_RATES.indexOf(1) : index
  const next = Math.min(Math.max(base + direction, 0), PLAYBACK_RATES.length - 1)
  return PLAYBACK_RATES[next] ?? 1
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

export function readLocalProgress(episodeId: number): StoredProgress | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(progressKey(episodeId))
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== "object") return null
    const record = parsed as Record<string, unknown>
    if (typeof record.positionSeconds !== "number" || typeof record.durationSeconds !== "number")
      return null
    return {
      positionSeconds: record.positionSeconds,
      durationSeconds: record.durationSeconds,
      completed: record.completed === true,
      updatedAt: typeof record.updatedAt === "number" ? record.updatedAt : 0,
    }
  } catch {
    return null
  }
}

export function writeLocalProgress(episodeId: number, progress: StoredProgress): void {
  if (typeof window === "undefined") return
  try {
    window.localStorage.setItem(progressKey(episodeId), JSON.stringify(progress))
  } catch {
    // ignore quota / privacy-mode errors
  }
}

/** Where a newly opened episode should resume from. Skips the first few seconds and finished episodes. */
export function resumePositionFor(
  progress: Pick<StoredProgress, "positionSeconds" | "completed"> | null,
  durationSeconds?: number,
): number {
  if (!progress || progress.completed) return 0
  const position = progress.positionSeconds
  if (!Number.isFinite(position) || position < 5) return 0
  if (durationSeconds && position > durationSeconds - 5) return 0
  return position
}

export function pickNewerProgress(
  local: StoredProgress | null,
  remote: StoredProgress | null,
): StoredProgress | null {
  if (!local) return remote
  if (!remote) return local
  return remote.updatedAt >= local.updatedAt ? remote : local
}

export const QUEUE_STORAGE_KEY = "pod-queue"
