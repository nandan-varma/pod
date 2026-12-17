/**
 * Fetches each configured public podcast RSS feed, validates it, and writes a deterministic
 * seed/seed.sql (shows, episodes, categories, FTS index rebuild).
 *
 * Usage: pnpm seed:build
 */
import { mkdirSync, writeFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { parseFeed } from "feedsmith"
import {
  CATEGORIES,
  type CategorySlug,
  FEEDS,
  type FeedConfig,
  PUBLIC_DOMAIN_EPISODES,
  PUBLIC_DOMAIN_SHOW,
} from "./seed-config"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const SEED_TIMESTAMP = Date.UTC(2026, 11, 17, 0, 0, 0)
const USER_AGENT = "PodSeedBuilder/1.0 (+https://pod.nandanvarma.workers.dev)"
const MIN_EPISODES_PER_FEED = 5
const MIN_ARTWORK_PX = 1000

interface SeedEpisode {
  id: number
  showId: number
  slug: string
  title: string
  description: string
  audioKind: "r2" | "external"
  audioSource: string
  mimeType: string | null
  sizeBytes: number | null
  durationSeconds: number
  publishedAt: number
  artworkUrl: string | null
  episodeNumber: number | null
  guid: string | null
  license: string | null
  attribution: string | null
}

interface SeedShow {
  id: number
  slug: string
  title: string
  author: string
  description: string
  website: string | null
  feedUrl: string | null
  license: string | null
  attribution: string | null
  artworkUrl: string
  language: string
  explicit: boolean
  featured: boolean
  categorySlugs: CategorySlug[]
  episodes: SeedEpisode[]
}

function log(message: string) {
  console.log(message)
}

async function fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs = 20_000) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    return await fetch(url, {
      redirect: "follow",
      ...init,
      headers: { "user-agent": USER_AGENT, ...(init.headers ?? {}) },
      signal: controller.signal,
    })
  } finally {
    clearTimeout(timer)
  }
}

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  rsquo: "\u2019",
  lsquo: "\u2018",
  rdquo: "\u201d",
  ldquo: "\u201c",
  ndash: "\u2013",
  mdash: "\u2014",
  hellip: "\u2026",
  copy: "\u00a9",
  reg: "\u00ae",
  trade: "\u2122",
  eacute: "\u00e9",
  egrave: "\u00e8",
  aacute: "\u00e1",
  ouml: "\u00f6",
  uuml: "\u00fc",
  auml: "\u00e4",
}

function decodeEntities(input: string): string {
  return input.replace(/&(#x[0-9a-f]+|#\d+|[a-z][a-z0-9]+);/gi, (match, entity: string) => {
    if (entity[0] === "#") {
      const code =
        entity[1] === "x" || entity[1] === "X"
          ? Number.parseInt(entity.slice(2), 16)
          : Number.parseInt(entity.slice(1), 10)
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : match
    }
    return NAMED_ENTITIES[entity.toLowerCase()] ?? match
  })
}

function htmlToText(html: string | undefined | null, maxLength = 1800): string {
  if (!html) return ""
  const withoutBlocks = html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|h[1-6]|blockquote|tr)>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\u2022 ")
  const stripped = withoutBlocks.replace(/<[^>]+>/g, " ")
  const text = decodeEntities(stripped)
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
  if (text.length <= maxLength) return text
  return `${text.slice(0, maxLength - 1).trimEnd()}\u2026`
}

function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function hashBase36(input: string, length = 5): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36).padStart(length, "0").slice(-length)
}

function parseDurationSeconds(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) return Math.round(value)
  if (typeof value === "string") {
    const trimmed = value.trim()
    if (/^\d+(\.\d+)?$/.test(trimmed)) return Math.round(Number(trimmed))
    const parts = trimmed.split(":").map((part) => Number(part))
    if (parts.length >= 1 && parts.every((part) => Number.isFinite(part))) {
      return Math.round(parts.reduce((total, part) => total * 60 + part, 0))
    }
  }
  return 0
}

function normalizeUrl(raw: string | undefined | null): string | null {
  if (!raw) return null
  const trimmed = raw.trim()
  if (!/^https?:\/\//i.test(trimmed)) return null
  return trimmed
}

/** Reads width/height from PNG, JPEG, WebP or GIF headers. Returns null when unknown. */
function imageDimensions(buffer: Uint8Array): { width: number; height: number } | null {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength)
  // PNG
  if (
    buffer.length >= 24 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { width: view.getUint32(16), height: view.getUint32(20) }
  }
  // GIF
  if (buffer.length >= 10 && buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) {
    return { width: view.getUint16(6, true), height: view.getUint16(8, true) }
  }
  // WebP
  if (
    buffer.length >= 30 &&
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    const chunk = String.fromCharCode(buffer[12], buffer[13], buffer[14], buffer[15])
    if (chunk === "VP8X") {
      const width = 1 + (buffer[24] | (buffer[25] << 8) | (buffer[26] << 16))
      const height = 1 + (buffer[27] | (buffer[28] << 8) | (buffer[29] << 16))
      return { width, height }
    }
    if (chunk === "VP8 ") {
      return { width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff }
    }
    if (chunk === "VP8L" && buffer.length >= 25) {
      const bits = buffer[21] | (buffer[22] << 8) | (buffer[23] << 16) | (buffer[24] << 24)
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 }
    }
  }
  // JPEG
  if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset++
        continue
      }
      const marker = buffer[offset + 1]
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2
        continue
      }
      const length = view.getUint16(offset + 2)
      if (
        marker >= 0xc0 &&
        marker <= 0xcf &&
        marker !== 0xc4 &&
        marker !== 0xc8 &&
        marker !== 0xcc
      ) {
        return { width: view.getUint16(offset + 7), height: view.getUint16(offset + 5) }
      }
      if (length < 2) break
      offset += 2 + length
    }
  }
  return null
}

interface ArtworkCheck {
  ok: boolean
  reason?: string
  url?: string
}

async function validateArtwork(
  rawUrl: string | null,
  declared?: { width?: number; height?: number },
): Promise<ArtworkCheck> {
  if (!rawUrl) return { ok: false, reason: "no artwork URL" }
  if (declared?.width && declared.width < MIN_ARTWORK_PX) {
    return { ok: false, reason: `declared artwork width ${declared.width}px < ${MIN_ARTWORK_PX}px` }
  }
  if (declared?.height && declared.height < MIN_ARTWORK_PX) {
    return {
      ok: false,
      reason: `declared artwork height ${declared.height}px < ${MIN_ARTWORK_PX}px`,
    }
  }
  const candidates = [rawUrl]
  if (rawUrl.startsWith("http://")) candidates.unshift(rawUrl.replace("http://", "https://"))
  let lastReason = "artwork request failed"
  for (const url of candidates) {
    try {
      const res = await fetchWithTimeout(
        url,
        { headers: { range: "bytes=0-131071", accept: "image/*" } },
        15_000,
      )
      if (!res.ok) {
        lastReason = `artwork HTTP ${res.status}`
        continue
      }
      const contentType = res.headers.get("content-type") ?? ""
      if (!contentType.startsWith("image/")) {
        lastReason = `artwork content-type ${contentType}`
        continue
      }
      const buffer = new Uint8Array(await res.arrayBuffer())
      const dimensions = imageDimensions(buffer)
      if (dimensions && (dimensions.width < MIN_ARTWORK_PX || dimensions.height < MIN_ARTWORK_PX)) {
        lastReason = `artwork is ${dimensions.width}x${dimensions.height}, below ${MIN_ARTWORK_PX}px`
        continue
      }
      return { ok: true, url }
    } catch (error) {
      lastReason = `artwork error: ${(error as Error).message}`
    }
  }
  return { ok: false, reason: lastReason }
}

async function checkEnclosure(url: string): Promise<{ ok: boolean; reason?: string }> {
  const tryRequest = async (init: RequestInit) => {
    const res = await fetchWithTimeout(url, init, 15_000)
    const status = res.status
    const contentType = res.headers.get("content-type") ?? ""
    // Drain/cancel the body so sockets are released.
    await res.body?.cancel().catch(() => {})
    return { status, contentType }
  }
  const isAudioType = (contentType: string) => {
    const type = contentType.toLowerCase()
    return (
      type.startsWith("audio/") ||
      type.startsWith("video/") ||
      type.includes("octet-stream") ||
      type.includes("mpegurl")
    )
  }
  try {
    let result = await tryRequest({ method: "HEAD" })
    // Some hosts (e.g. Acast) answer HEAD with 200 text/plain but stream the audio on GET.
    if (
      result.status === 405 ||
      result.status === 403 ||
      result.status === 501 ||
      result.status >= 500 ||
      !isAudioType(result.contentType)
    ) {
      result = await tryRequest({ method: "GET", headers: { range: "bytes=0-1" } })
    }
    if (!(result.status === 200 || result.status === 206)) {
      return { ok: false, reason: `enclosure HTTP ${result.status}` }
    }
    if (!isAudioType(result.contentType)) {
      return { ok: false, reason: `enclosure content-type ${result.contentType}` }
    }
    return { ok: true }
  } catch (error) {
    return { ok: false, reason: `enclosure error: ${(error as Error).message}` }
  }
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++
      results[index] = await fn(items[index], index)
    }
  })
  await Promise.all(workers)
  return results
}

const usedEpisodeSlugs = new Set<string>(
  PUBLIC_DOMAIN_EPISODES.map((episode) => `${PUBLIC_DOMAIN_SHOW.slug}-${episode.slug}`),
)

function uniqueEpisodeSlug(showSlug: string, title: string, key: string): string {
  const base = `${showSlug}-${slugify(title).slice(0, 64)}`.replace(/-+$/g, "")
  let candidate = `${base}-${hashBase36(key)}`
  let counter = 2
  while (usedEpisodeSlugs.has(candidate)) {
    candidate = `${base}-${hashBase36(`${key}:${counter}`)}`
    counter++
  }
  usedEpisodeSlugs.add(candidate)
  return candidate
}

interface FeedResult {
  config: FeedConfig
  show?: SeedShow
  droppedEpisodes: string[]
  droppedReason?: string
}

async function buildFeedShow(config: FeedConfig, showId: number): Promise<FeedResult> {
  const droppedEpisodes: string[] = []
  try {
    const res = await fetchWithTimeout(config.feedUrl)
    if (!res.ok) return { config, droppedEpisodes, droppedReason: `feed HTTP ${res.status}` }
    const xml = await res.text()
    const parsed = parseFeed(xml)
    if (parsed.format !== "rss") {
      return { config, droppedEpisodes, droppedReason: `unsupported feed format ${parsed.format}` }
    }
    const feed = parsed.feed
    const title = htmlToText(feed.title, 200) || config.slug
    const rawArtwork =
      normalizeUrl(feed.itunes?.image) ??
      normalizeUrl(feed.image?.url) ??
      normalizeUrl(feed.items?.[0]?.itunes?.image)
    const artwork = await validateArtwork(rawArtwork, {
      width: feed.image?.width,
      height: feed.image?.height,
    })
    if (!artwork.ok || !artwork.url) {
      return { config, droppedEpisodes, droppedReason: artwork.reason ?? "artwork invalid" }
    }
    const author =
      htmlToText(feed.itunes?.author, 160) ||
      htmlToText(feed.itunes?.owner?.name, 160) ||
      htmlToText(feed.managingEditor?.name, 160) ||
      htmlToText(title, 160)
    const description = htmlToText(
      feed.itunes?.summary ?? feed.description ?? feed.itunes?.title ?? "",
      1400,
    )
    const publisherLicense =
      htmlToText(feed.copyright, 240) || "All rights reserved by the publisher."
    const attribution = `Streamed from the publisher's public RSS feed (${new URL(config.feedUrl).hostname}). Artwork and audio © ${author}.`
    const website = normalizeUrl(feed.link)
    const explicit = feed.itunes?.explicit === true

    const rawItems = (feed.items ?? [])
      .filter((item) => {
        const enclosure = item.enclosures?.[0]
        return Boolean(enclosure?.url && item.title)
      })
      .slice(0, (config.limit ?? 10) + 6)

    const candidates = rawItems.map((item) => {
      const enclosure = item.enclosures?.[0]
      const url = normalizeUrl(enclosure?.url)
      const publishedAt = Date.parse(item.pubDate ?? "") || 0
      const duration = parseDurationSeconds(item.itunes?.duration)
      const guid = item.guid?.value ?? url ?? item.title ?? ""
      const itemTitle = htmlToText(item.title ?? "", 300)
      const itemDescription = htmlToText(
        item.description ?? item.content?.encoded ?? item.itunes?.summary ?? "",
        1800,
      )
      return {
        url,
        publishedAt,
        duration,
        guid,
        title: itemTitle,
        description: itemDescription,
        mimeType: normalizeUrl(enclosure?.url)
          ? enclosure?.type?.split(";")[0]?.trim() || null
          : null,
        sizeBytes:
          typeof enclosure?.length === "number" && enclosure.length > 0 ? enclosure.length : null,
        artworkUrl: normalizeUrl(item.itunes?.image) ?? artwork.url ?? null,
        episodeNumber: typeof item.itunes?.episode === "number" ? item.itunes.episode : null,
      }
    })

    const checked = await mapWithConcurrency(
      candidates.slice(0, (config.limit ?? 10) + 4),
      6,
      async (candidate) => {
        if (!candidate.url)
          return { ok: false as const, candidate, reason: "missing enclosure URL" }
        if (!candidate.publishedAt)
          return { ok: false as const, candidate, reason: "missing pubDate" }
        if (candidate.duration <= 0)
          return { ok: false as const, candidate, reason: "missing duration" }
        if (!candidate.title) return { ok: false as const, candidate, reason: "missing title" }
        const check = await checkEnclosure(candidate.url)
        return check.ok
          ? { ok: true as const, candidate }
          : { ok: false as const, candidate, reason: check.reason ?? "enclosure failed" }
      },
    )

    const accepted = checked.filter((entry) => entry.ok).slice(0, config.limit ?? 10)
    for (const entry of checked) {
      if (!entry.ok) droppedEpisodes.push(`${entry.candidate.title}: ${entry.reason}`)
    }
    // Keep episodes newest-first for readable ids; the seed generator sorts output deterministically.
    const episodes: SeedEpisode[] = accepted.map((entry, index) => {
      const candidate = entry.candidate
      return {
        id: showId * 1000 + index + 1,
        showId,
        slug: uniqueEpisodeSlug(config.slug, candidate.title, `${config.slug}|${candidate.guid}`),
        title: candidate.title,
        description: candidate.description,
        audioKind: "external",
        audioSource: candidate.url as string,
        mimeType: candidate.mimeType ?? "audio/mpeg",
        sizeBytes: candidate.sizeBytes,
        durationSeconds: candidate.duration,
        publishedAt: candidate.publishedAt,
        artworkUrl: candidate.artworkUrl,
        episodeNumber: candidate.episodeNumber,
        guid: candidate.guid.slice(0, 400),
        license: publisherLicense,
        attribution: `${title} — ${author}. ${attribution}`,
      }
    })
    if (episodes.length < MIN_EPISODES_PER_FEED) {
      return {
        config,
        droppedEpisodes,
        droppedReason: `only ${episodes.length} valid episode(s) (need ${MIN_EPISODES_PER_FEED})`,
      }
    }
    const show: SeedShow = {
      id: showId,
      slug: config.slug,
      title,
      author,
      description,
      website,
      feedUrl: config.feedUrl,
      license: publisherLicense,
      attribution,
      artworkUrl: artwork.url,
      language: feed.language?.trim() || "en",
      explicit,
      featured: config.featured === true,
      categorySlugs: config.categorySlugs,
      episodes,
    }
    return { config, show, droppedEpisodes }
  } catch (error) {
    return { config, droppedEpisodes, droppedReason: (error as Error).message }
  }
}

function sqlString(value: string | null | undefined): string {
  if (value === null || value === undefined) return "NULL"
  const escaped = value
    .replaceAll(String.fromCharCode(0), "")
    .replace(/\r\n?/g, "\n")
    .replace(/'/g, "''")
  return `'${escaped}'`
}

function sqlNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return "NULL"
  return String(Math.round(value))
}

function buildSql(shows: SeedShow[]): string {
  const lines: string[] = []
  lines.push("-- Pod showcase seed data. Generated by scripts/build-seed.ts — do not edit by hand.")
  lines.push(
    "-- Idempotent: seeded rows (created_by IS NULL) are replaced and the FTS index is rebuilt.",
  )
  lines.push("-- No users are created; seeded catalogue rows have created_by = NULL.")
  lines.push("")
  lines.push("PRAGMA defer_foreign_keys = ON;")
  lines.push("")
  lines.push("DELETE FROM episodes WHERE created_by IS NULL AND show_id BETWEEN 1 AND 13;")
  lines.push("DELETE FROM shows WHERE created_by IS NULL AND id BETWEEN 1 AND 13;")
  lines.push("DELETE FROM show_categories WHERE show_id BETWEEN 1 AND 13;")
  lines.push(`DELETE FROM categories WHERE id BETWEEN 1 AND ${CATEGORIES.length};`)
  lines.push("")

  for (const [index, category] of CATEGORIES.entries()) {
    lines.push(
      `INSERT INTO categories (id, slug, name) VALUES (${index + 1}, ${sqlString(category.slug)}, ${sqlString(category.name)});`,
    )
  }
  lines.push("")

  for (const show of [...shows].sort((a, b) => a.id - b.id)) {
    lines.push(
      "INSERT INTO shows (id, slug, title, author, description, website, feed_url, license, attribution, artwork_url, language, explicit, featured, created_by, created_at, updated_at) VALUES (" +
        [
          sqlNumber(show.id),
          sqlString(show.slug),
          sqlString(show.title),
          sqlString(show.author),
          sqlString(show.description),
          sqlString(show.website),
          sqlString(show.feedUrl),
          sqlString(show.license),
          sqlString(show.attribution),
          sqlString(show.artworkUrl),
          sqlString(show.language),
          show.explicit ? "1" : "0",
          show.featured ? "1" : "0",
          "NULL",
          sqlNumber(SEED_TIMESTAMP),
          sqlNumber(SEED_TIMESTAMP),
        ].join(", ") +
        ");",
    )
    for (const categorySlug of show.categorySlugs) {
      const categoryId = CATEGORIES.findIndex((category) => category.slug === categorySlug) + 1
      if (categoryId <= 0) throw new Error(`Unknown category ${categorySlug}`)
      lines.push(
        `INSERT INTO show_categories (show_id, category_id) VALUES (${show.id}, ${categoryId});`,
      )
    }
    lines.push("")
  }

  const allEpisodes = shows.flatMap((show) => show.episodes).sort((a, b) => a.id - b.id)
  for (const episode of allEpisodes) {
    lines.push(
      "INSERT INTO episodes (id, show_id, slug, title, description, audio_kind, audio_source, mime_type, size_bytes, duration_seconds, published_at, artwork_url, episode_number, guid, license, attribution, created_by, created_at, updated_at) VALUES (" +
        [
          sqlNumber(episode.id),
          sqlNumber(episode.showId),
          sqlString(episode.slug),
          sqlString(episode.title),
          sqlString(episode.description),
          sqlString(episode.audioKind),
          sqlString(episode.audioSource),
          sqlString(episode.mimeType),
          sqlNumber(episode.sizeBytes),
          sqlNumber(episode.durationSeconds),
          sqlNumber(episode.publishedAt),
          sqlString(episode.artworkUrl),
          sqlNumber(episode.episodeNumber),
          sqlString(episode.guid),
          sqlString(episode.license),
          sqlString(episode.attribution),
          "NULL",
          sqlNumber(SEED_TIMESTAMP),
          sqlNumber(SEED_TIMESTAMP),
        ].join(", ") +
        ");",
    )
  }
  lines.push("")
  lines.push(
    "-- Rebuild the FTS5 index from the current catalogue (also covers any edits since last seed).",
  )
  lines.push("DELETE FROM search_fts;")
  lines.push(
    "INSERT INTO search_fts (entity_type, entity_id, slug, title, description) SELECT 'show', CAST(id AS TEXT), slug, title, description FROM shows;",
  )
  lines.push(
    "INSERT INTO search_fts (entity_type, entity_id, slug, title, description) SELECT 'episode', CAST(id AS TEXT), slug, title, description FROM episodes;",
  )
  lines.push("")
  return lines.join("\n")
}

async function main() {
  const stamp = Date.UTC(2026, 11, 17, 0, 0, 0)
  log(
    `Building seed from ${FEEDS.length} public RSS feeds + ${PUBLIC_DOMAIN_EPISODES.length} public-domain recordings...\n`,
  )
  const results = await mapWithConcurrency(FEEDS, 4, async (config, index) => {
    const result = await buildFeedShow(config, index + 1)
    if (result.show) {
      log(
        `  ✓ [${config.categorySlugs.join(", ")}] ${result.show.title} (${result.show.episodes.length} episodes, artwork ok, ${result.droppedEpisodes.length} candidate(s) skipped)`,
      )
    } else {
      log(
        `  ✗ [${config.categorySlugs.join(", ")}] ${config.slug} — DROPPED: ${result.droppedReason}`,
      )
    }
    return result
  })

  const shows: SeedShow[] = results.flatMap((result) => (result.show ? [result.show] : []))
  if (shows.length < 8) {
    throw new Error(`Only ${shows.length} feeds passed validation (need at least 8)`)
  }

  const podcastShow: SeedShow = {
    id: PUBLIC_DOMAIN_SHOW.id,
    slug: PUBLIC_DOMAIN_SHOW.slug,
    title: PUBLIC_DOMAIN_SHOW.title,
    author: PUBLIC_DOMAIN_SHOW.author,
    description: PUBLIC_DOMAIN_SHOW.description,
    website: PUBLIC_DOMAIN_SHOW.website,
    feedUrl: null,
    license: PUBLIC_DOMAIN_SHOW.license,
    attribution: PUBLIC_DOMAIN_SHOW.attribution,
    artworkUrl: PUBLIC_DOMAIN_SHOW.artworkUrl,
    language: PUBLIC_DOMAIN_SHOW.language,
    explicit: false,
    featured: PUBLIC_DOMAIN_SHOW.featured,
    categorySlugs: [...PUBLIC_DOMAIN_SHOW.categorySlugs],
    episodes: PUBLIC_DOMAIN_EPISODES.map((episode) => ({
      id: episode.id,
      showId: PUBLIC_DOMAIN_SHOW.id,
      slug: `${PUBLIC_DOMAIN_SHOW.slug}-${episode.slug}`,
      title: episode.title,
      description: episode.description,
      audioKind: "r2",
      audioSource: episode.r2Key,
      mimeType: "audio/mpeg",
      sizeBytes: episode.sizeBytes,
      durationSeconds: episode.durationSeconds,
      publishedAt: Date.parse(episode.publishedAt),
      artworkUrl: null,
      episodeNumber: episode.episodeNumber,
      guid: `librivox:${episode.archiveFile}`,
      license: PUBLIC_DOMAIN_SHOW.license,
      attribution: PUBLIC_DOMAIN_SHOW.attribution,
    })),
  }
  shows.push(podcastShow)

  const sql = buildSql(shows)
  const outDir = resolve(ROOT, "seed")
  mkdirSync(outDir, { recursive: true })
  writeFileSync(resolve(outDir, "seed.sql"), sql)

  const episodeCount = shows.reduce((total, show) => total + show.episodes.length, 0)
  const used = shows.filter((show) => show.feedUrl !== null).length
  log("")
  log(
    `Wrote seed/seed.sql — ${shows.length} shows (${used} RSS feeds + 1 public-domain showcase), ${episodeCount} episodes.`,
  )
  log(`Seed timestamp: ${new Date(stamp).toISOString()}`)
  log("")
  log("Feeds used:")
  for (const show of shows) {
    log(
      `  - ${show.title} [${show.categorySlugs.join(", ")}] — ${show.feedUrl ?? "R2 public-domain showcase"} (${show.episodes.length} episodes)`,
    )
  }
  const dropped = results.filter((result) => !result.show)
  if (dropped.length > 0) {
    log("\nFeeds dropped:")
    for (const result of dropped) log(`  - ${result.config.feedUrl}: ${result.droppedReason}`)
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
