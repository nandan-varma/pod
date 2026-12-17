import { describe, expect, it } from "vitest"
import {
  audioKeyFor,
  chunkCountFor,
  coverKeyFor,
  expectedPartLength,
  extensionForAudio,
  extensionForCover,
  isAllowedAudioKey,
  isAllowedCoverKey,
  mimeFromKey,
  normalizeContentType,
  parseStoredParts,
  sanitizeFilename,
} from "@/server/storage"

describe("upload validation helpers", () => {
  it("maps allowed content types to extensions", () => {
    expect(extensionForAudio("audio/mpeg")).toBe("mp3")
    expect(extensionForAudio("audio/mp4; codecs=mp4a")).toBe("m4a")
    expect(extensionForAudio("audio/x-m4a")).toBe("m4a")
    expect(extensionForAudio("application/x-msdownload")).toBeNull()
    expect(extensionForCover("image/png")).toBe("png")
    expect(extensionForCover("image/svg+xml")).toBeNull()
    expect(normalizeContentType("Audio/MPEG; charset=binary")).toBe("audio/mpeg")
  })

  it("chunks files into the expected number of parts and validates exact part lengths", () => {
    expect(chunkCountFor(1, 1000)).toBe(1)
    expect(chunkCountFor(1000, 1000)).toBe(1)
    expect(chunkCountFor(1001, 1000)).toBe(2)
    expect(expectedPartLength(2500, 1000, 1)).toBe(1000)
    expect(expectedPartLength(2500, 1000, 2)).toBe(1000)
    expect(expectedPartLength(2500, 1000, 3)).toBe(500)
    expect(expectedPartLength(2500, 1000, 0)).toBeNull()
    expect(expectedPartLength(2500, 1000, 4)).toBeNull()
    expect(expectedPartLength(2500, 1000, 1.5)).toBeNull()
  })

  it("only serves audio from audio/ and public-domain/ and covers from covers/", () => {
    expect(isAllowedAudioKey("audio/2026/abc.mp3")).toBe(true)
    expect(isAllowedAudioKey("public-domain/grimms/a.mp3")).toBe(true)
    expect(isAllowedAudioKey("../secrets.mp3")).toBe(false)
    expect(isAllowedAudioKey("audio/../covers/x.png")).toBe(false)
    expect(isAllowedAudioKey("audio//x.mp3")).toBe(false)
    expect(isAllowedAudioKey("covers/x.png")).toBe(false)
    expect(isAllowedAudioKey("audio/")).toBe(false)
    expect(isAllowedCoverKey("covers/abc.png")).toBe(true)
    expect(isAllowedCoverKey("covers/../audio/x.mp3")).toBe(false)
    expect(isAllowedCoverKey("audio/x.mp3")).toBe(false)
  })

  it("builds deterministic, prefixed object keys", () => {
    const created = Date.UTC(2026, 11, 17)
    expect(audioKeyFor("abc-123", "audio/mp4", created)).toBe("audio/2026/abc-123.m4a")
    expect(coverKeyFor("cov-1", "image/webp")).toBe("covers/cov-1.webp")
  })

  it("sanitizes filenames and strips control characters", () => {
    expect(sanitizeFilename("../../etc/passwd")).toBe("passwd")
    expect(sanitizeFilename("My Episode\\final.mp3")).toBe("final.mp3")
    expect(sanitizeFilename("\u0000bad\u001fname.mp3")).toBe("badname.mp3")
    expect(sanitizeFilename("")).toBe("audio")
  })

  it("parses stored multipart parts defensively", () => {
    expect(parseStoredParts('[{"partNumber":1,"etag":"a"},{"partNumber":2,"etag":"b"}]')).toEqual([
      { partNumber: 1, etag: "a" },
      { partNumber: 2, etag: "b" },
    ])
    expect(parseStoredParts('{"oops":true}')).toEqual([])
    expect(parseStoredParts("not json")).toEqual([])
    expect(parseStoredParts('[{"partNumber":1}]')).toEqual([])
  })

  it("derives fallback mime types from keys", () => {
    expect(mimeFromKey("audio/2026/a.mp3")).toBe("audio/mpeg")
    expect(mimeFromKey("public-domain/x.m4a")).toBe("audio/mp4")
    expect(mimeFromKey("covers/x.webp")).toBe("image/webp")
    expect(mimeFromKey("audio/x.unknown")).toBe("application/octet-stream")
  })
})
