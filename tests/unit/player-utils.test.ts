import { describe, expect, it } from "vitest"
import { nextPlaybackRate, pickNewerProgress, resumePositionFor } from "@/lib/player-utils"

describe("player utilities", () => {
  it("resumes only unfinished episodes past the opening seconds", () => {
    expect(resumePositionFor({ positionSeconds: 120, completed: false })).toBe(120)
    expect(resumePositionFor({ positionSeconds: 2, completed: false })).toBe(0)
    expect(resumePositionFor({ positionSeconds: 120, completed: true })).toBe(0)
    expect(resumePositionFor(null)).toBe(0)
    expect(resumePositionFor({ positionSeconds: 598, completed: false }, 600)).toBe(0)
  })

  it("prefers the newer progress record", () => {
    const local = { positionSeconds: 10, durationSeconds: 100, completed: false, updatedAt: 100 }
    const remote = { positionSeconds: 50, durationSeconds: 100, completed: false, updatedAt: 200 }
    expect(pickNewerProgress(local, remote)?.positionSeconds).toBe(50)
    expect(pickNewerProgress(remote, local)?.positionSeconds).toBe(50)
    expect(pickNewerProgress(null, remote)?.positionSeconds).toBe(50)
    expect(pickNewerProgress(local, null)?.positionSeconds).toBe(10)
    expect(pickNewerProgress(null, null)).toBeNull()
  })

  it("steps through playback rates and clamps at the ends", () => {
    expect(nextPlaybackRate(1, 1)).toBe(1.25)
    expect(nextPlaybackRate(1, -1)).toBe(0.75)
    expect(nextPlaybackRate(2, 1)).toBe(2)
    expect(nextPlaybackRate(0.75, -1)).toBe(0.75)
    expect(nextPlaybackRate(1.13, 1)).toBe(1.25)
  })
})
