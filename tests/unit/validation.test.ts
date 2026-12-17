import { describe, expect, it } from "vitest"
import {
  episodeInputSchema,
  externalEpisodeInputSchema,
  progressSchema,
  r2EpisodeInputSchema,
  showInputSchema,
  uploadInitSchema,
} from "@/lib/validation"

const baseEpisode = {
  showId: 1,
  title: "A brand new episode",
  description: "",
  publishedAt: "2026-12-17T12:00:00.000Z",
  durationSeconds: 120,
  artworkUrl: "",
  license: "",
  attribution: "",
}

describe("episode validation", () => {
  it("accepts a valid R2 upload and rejects non-audio keys", () => {
    expect(
      r2EpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "r2",
        audioKey: "audio/2026/abc.mp3",
      }).success,
    ).toBe(true)
    expect(
      r2EpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "r2",
        audioKey: "covers/abc.png",
      }).success,
    ).toBe(false)
    expect(
      r2EpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "r2",
        audioKey: "audio/../x.mp3",
      }).success,
    ).toBe(false)
    expect(
      r2EpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "r2",
        audioKey: "audio/placeholder",
      }).success,
    ).toBe(true)
  })

  it("accepts only http(s) external audio URLs", () => {
    expect(
      externalEpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "external",
        audioUrl: "https://cdn.example.com/a.mp3",
      }).success,
    ).toBe(true)
    expect(
      externalEpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "external",
        audioUrl: "javascript:alert(1)",
      }).success,
    ).toBe(false)
    expect(
      externalEpisodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "external",
        audioUrl: "ftp://example.com/a.mp3",
      }).success,
    ).toBe(false)
  })

  it("rejects invalid metadata", () => {
    const parse = (override: Record<string, unknown>) =>
      episodeInputSchema.safeParse({
        ...baseEpisode,
        audioKind: "r2",
        audioKey: "audio/x.mp3",
        ...override,
      }).success
    expect(parse({ title: "x" })).toBe(false)
    expect(parse({ durationSeconds: 0 })).toBe(false)
    expect(parse({ durationSeconds: 1.5 })).toBe(false)
    expect(parse({ publishedAt: "not-a-date" })).toBe(false)
    expect(parse({ showId: 0 })).toBe(false)
    expect(parse({ artworkUrl: "javascript:alert(1)" })).toBe(false)
    expect(parse({ artworkUrl: "https://example.com/cover.jpg" })).toBe(true)
    expect(parse({ artworkUrl: "/api/covers/covers/abc.png" })).toBe(true)
  })
})

describe("show validation", () => {
  const base = {
    title: "My Show",
    author: "Me",
    description: "",
    website: "",
    license: "",
    attribution: "",
    artworkUrl: "",
    categorySlug: "science",
  }
  it("requires a title, author and category and validates the website", () => {
    expect(showInputSchema.safeParse(base).success).toBe(true)
    expect(showInputSchema.safeParse({ ...base, title: "" }).success).toBe(false)
    expect(showInputSchema.safeParse({ ...base, author: " " }).success).toBe(false)
    expect(showInputSchema.safeParse({ ...base, categorySlug: "" }).success).toBe(false)
    expect(showInputSchema.safeParse({ ...base, website: "not-a-url" }).success).toBe(false)
    expect(showInputSchema.safeParse({ ...base, website: "https://example.com" }).success).toBe(
      true,
    )
  })
})

describe("upload and progress payloads", () => {
  it("validates upload init payloads", () => {
    expect(
      uploadInitSchema.safeParse({ filename: "a.mp3", contentType: "audio/mpeg", sizeBytes: 10 })
        .success,
    ).toBe(true)
    expect(
      uploadInitSchema.safeParse({ filename: "a.mp3", contentType: "audio/mpeg", sizeBytes: 0 })
        .success,
    ).toBe(false)
    expect(
      uploadInitSchema.safeParse({ filename: "", contentType: "audio/mpeg", sizeBytes: 10 })
        .success,
    ).toBe(false)
  })
  it("validates progress payloads and defaults completed to false", () => {
    const parsed = progressSchema.safeParse({
      episodeId: 3,
      positionSeconds: 12.5,
      durationSeconds: 100,
    })
    expect(parsed.success).toBe(true)
    if (parsed.success) expect(parsed.data.completed).toBe(false)
    expect(
      progressSchema.safeParse({ episodeId: -1, positionSeconds: 1, durationSeconds: 1 }).success,
    ).toBe(false)
    expect(
      progressSchema.safeParse({ episodeId: 1, positionSeconds: -2, durationSeconds: 1 }).success,
    ).toBe(false)
  })
})
