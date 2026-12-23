import { createServerFn } from "@tanstack/react-start"
import { and, eq, sql } from "drizzle-orm"
import { z } from "zod"
import {
  categories,
  episodeFavorites,
  episodes,
  queueItems,
  showCategories,
  showSubscriptions,
  shows,
  uploads,
} from "@/db/schema"
import {
  episodeInputSchema,
  episodeUpdateSchema,
  showInputSchema,
  showUpdateSchema,
} from "@/lib/validation"
import { isAllowedAudioKey, isAllowedCoverKey } from "@/server/storage"

// Server-only modules (env, drizzle/d1, auth) are imported dynamically inside handler bodies so
// TanStack Start strips them from the client bundle along with the handlers themselves.

// ---------------------------------------------------------------------------
// Read functions (SSR loaders)
// ---------------------------------------------------------------------------

export const getHomeDataFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ getSessionUser, getRequestOrigin }, { getHomeData }] = await Promise.all([
    import("@/server/session"),
    import("@/server/queries"),
  ])
  const user = await getSessionUser()
  return { ...(await getHomeData(user?.id ?? null)), origin: getRequestOrigin() }
})

export const getShowPageFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().trim().min(1).max(200) }))
  .handler(async ({ data }) => {
    const [{ getSessionUser, getRequestOrigin }, { getShowPageData }] = await Promise.all([
      import("@/server/session"),
      import("@/server/queries"),
    ])
    const user = await getSessionUser()
    const page = await getShowPageData(data.slug, user ? { id: user.id, email: user.email } : null)
    return page ? { ...page, origin: getRequestOrigin() } : null
  })

export const getEpisodePageFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().trim().min(1).max(260) }))
  .handler(async ({ data }) => {
    const [{ getSessionUser, getRequestOrigin }, { getEpisodePageData }] = await Promise.all([
      import("@/server/session"),
      import("@/server/queries"),
    ])
    const user = await getSessionUser()
    const page = await getEpisodePageData(
      data.slug,
      user ? { id: user.id, email: user.email } : null,
    )
    return page ? { ...page, origin: getRequestOrigin() } : null
  })

export const getLibraryFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ requireUser }, { getLibraryData }] = await Promise.all([
    import("@/server/session"),
    import("@/server/queries"),
  ])
  const user = await requireUser()
  return getLibraryData(user.id)
})

export const getUploaderDataFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ getSessionUser, canUpload }, { getUploaderData }] = await Promise.all([
    import("@/server/session"),
    import("@/server/queries"),
  ])
  const user = await getSessionUser()
  if (!user || !canUpload(user)) return { isUploader: false as const, data: null }
  return { isUploader: true as const, data: await getUploaderData(user.id) }
})

export const getUploaderFormsFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ requireUploader }, { getUploaderFormsData }] = await Promise.all([
    import("@/server/session"),
    import("@/server/queries"),
  ])
  await requireUploader()
  return getUploaderFormsData()
})

// ---------------------------------------------------------------------------
// Listener library mutations
// ---------------------------------------------------------------------------

export const toggleSubscriptionFn = createServerFn({ method: "POST" })
  .validator(z.object({ showId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const [{ requireUser }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUser()
    const db = getDb()
    const existing = await db
      .select({ showId: showSubscriptions.showId })
      .from(showSubscriptions)
      .where(and(eq(showSubscriptions.userId, user.id), eq(showSubscriptions.showId, data.showId)))
      .get()
    if (existing) {
      await db
        .delete(showSubscriptions)
        .where(
          and(eq(showSubscriptions.userId, user.id), eq(showSubscriptions.showId, data.showId)),
        )
      return { subscribed: false }
    }
    const show = await db
      .select({ id: shows.id })
      .from(shows)
      .where(eq(shows.id, data.showId))
      .get()
    if (!show) throw new Error("Show not found.")
    await db
      .insert(showSubscriptions)
      .values({ userId: user.id, showId: data.showId, createdAt: new Date() })
      .onConflictDoNothing()
    return { subscribed: true }
  })

export const toggleFavoriteFn = createServerFn({ method: "POST" })
  .validator(z.object({ episodeId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const [{ requireUser }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUser()
    const db = getDb()
    const existing = await db
      .select({ episodeId: episodeFavorites.episodeId })
      .from(episodeFavorites)
      .where(
        and(eq(episodeFavorites.userId, user.id), eq(episodeFavorites.episodeId, data.episodeId)),
      )
      .get()
    if (existing) {
      await db
        .delete(episodeFavorites)
        .where(
          and(eq(episodeFavorites.userId, user.id), eq(episodeFavorites.episodeId, data.episodeId)),
        )
      return { favorited: false }
    }
    const episode = await db
      .select({ id: episodes.id })
      .from(episodes)
      .where(eq(episodes.id, data.episodeId))
      .get()
    if (!episode) throw new Error("Episode not found.")
    await db
      .insert(episodeFavorites)
      .values({ userId: user.id, episodeId: data.episodeId, createdAt: new Date() })
      .onConflictDoNothing()
    return { favorited: true }
  })

export const addToQueueFn = createServerFn({ method: "POST" })
  .validator(z.object({ episodeId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const [{ requireUser }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUser()
    const db = getDb()
    const episode = await db
      .select({ id: episodes.id })
      .from(episodes)
      .where(eq(episodes.id, data.episodeId))
      .get()
    if (!episode) throw new Error("Episode not found.")
    const existing = await db
      .select({ id: queueItems.id })
      .from(queueItems)
      .where(and(eq(queueItems.userId, user.id), eq(queueItems.episodeId, data.episodeId)))
      .get()
    if (existing) return { inQueue: true, added: false }
    const maxRow = await db
      .select({ maxPosition: sql<number | null>`max(${queueItems.position})` })
      .from(queueItems)
      .where(eq(queueItems.userId, user.id))
      .get()
    await db.insert(queueItems).values({
      userId: user.id,
      episodeId: data.episodeId,
      position: (maxRow?.maxPosition ?? 0) + 1,
      addedAt: new Date(),
    })
    return { inQueue: true, added: true }
  })

export const removeFromQueueFn = createServerFn({ method: "POST" })
  .validator(z.object({ episodeId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const [{ requireUser }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUser()
    const db = getDb()
    await db
      .delete(queueItems)
      .where(and(eq(queueItems.userId, user.id), eq(queueItems.episodeId, data.episodeId)))
    return { ok: true }
  })

export const clearQueueFn = createServerFn({ method: "POST" }).handler(async () => {
  const [{ requireUser }, { getDb }] = await Promise.all([
    import("@/server/session"),
    import("@/server/db"),
  ])
  const user = await requireUser()
  const db = getDb()
  await db.delete(queueItems).where(eq(queueItems.userId, user.id))
  return { ok: true }
})

// ---------------------------------------------------------------------------
// Uploader catalogue management
// ---------------------------------------------------------------------------

function slugifyTitle(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
}

function randomSuffix(length = 5): string {
  const bytes = crypto.getRandomValues(new Uint8Array(4))
  let value = 0
  for (const byte of bytes) value = (value * 256 + byte) % 0xffffffff
  return value.toString(36).padStart(length, "0").slice(-length)
}

async function uniqueShowSlug(title: string, excludeId?: number): Promise<string> {
  const { getDb } = await import("@/server/db")
  const db = getDb()
  const base = slugifyTitle(title) || "show"
  let candidate = base
  for (let attempt = 2; attempt < 100; attempt++) {
    const existing = await db
      .select({ id: shows.id })
      .from(shows)
      .where(eq(shows.slug, candidate))
      .get()
    if (!existing || existing.id === excludeId) return candidate
    candidate = `${base}-${attempt}`
  }
  return `${base}-${randomSuffix()}`
}

async function uniqueEpisodeSlug(title: string): Promise<string> {
  const { getDb } = await import("@/server/db")
  const db = getDb()
  const base = slugifyTitle(title) || "episode"
  let candidate = `${base}-${randomSuffix()}`
  for (let attempt = 0; attempt < 8; attempt++) {
    const existing = await db
      .select({ id: episodes.id })
      .from(episodes)
      .where(eq(episodes.slug, candidate))
      .get()
    if (!existing) return candidate
    candidate = `${base}-${randomSuffix(6)}`
  }
  throw new Error("Could not generate a unique episode URL. Try a different title.")
}

function coverKeyFromUrl(url: string | null | undefined): string | null {
  if (!url?.startsWith("/api/covers/")) return null
  const key = url.slice("/api/covers/".length)
  return isAllowedCoverKey(key) ? key : null
}

async function deleteOwnedMedia(keys: Array<string | null | undefined>) {
  const { env } = await import("cloudflare:workers")
  const unique = [...new Set(keys.filter((key): key is string => Boolean(key)))]
  await Promise.all(unique.map((key) => env.AUDIO.delete(key).catch(() => undefined)))
}

export const createShowFn = createServerFn({ method: "POST" })
  .validator(showInputSchema)
  .handler(async ({ data }) => {
    const [{ requireUploader }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUploader()
    const db = getDb()
    const category = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, data.categorySlug))
      .get()
    if (!category) throw new Error("Choose a valid category.")
    const slug = await uniqueShowSlug(data.title)
    const now = new Date()
    const inserted = await db
      .insert(shows)
      .values({
        slug,
        title: data.title,
        author: data.author,
        description: data.description,
        website: data.website || null,
        feedUrl: null,
        license: data.license || null,
        attribution: data.attribution || null,
        artworkUrl: data.artworkUrl || null,
        language: "en",
        explicit: false,
        featured: false,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: shows.id, slug: shows.slug })
    const show = inserted[0]
    if (!show) throw new Error("Could not create the show.")
    await db.insert(showCategories).values({ showId: show.id, categoryId: category.id })
    return { id: show.id, slug: show.slug }
  })

export const updateShowFn = createServerFn({ method: "POST" })
  .validator(showUpdateSchema)
  .handler(async ({ data }) => {
    const [{ requireUploader }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUploader()
    const db = getDb()
    const existing = await db.select().from(shows).where(eq(shows.id, data.id)).get()
    if (!existing) throw new Error("Show not found.")
    if (existing.createdBy !== user.id) throw new Error("You can only edit shows you created.")
    const category = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.slug, data.categorySlug))
      .get()
    if (!category) throw new Error("Choose a valid category.")
    await db
      .update(shows)
      .set({
        title: data.title,
        author: data.author,
        description: data.description,
        website: data.website || null,
        license: data.license || null,
        attribution: data.attribution || null,
        artworkUrl: data.artworkUrl || null,
        updatedAt: new Date(),
      })
      .where(eq(shows.id, data.id))
    await db.delete(showCategories).where(eq(showCategories.showId, data.id))
    await db.insert(showCategories).values({ showId: data.id, categoryId: category.id })
    const previousCover = coverKeyFromUrl(existing.artworkUrl)
    const nextCover = coverKeyFromUrl(data.artworkUrl)
    if (previousCover && previousCover !== nextCover) await deleteOwnedMedia([previousCover])
    return { id: data.id, slug: existing.slug }
  })

export const deleteShowFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const [{ requireUploader }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUploader()
    const db = getDb()
    const existing = await db.select().from(shows).where(eq(shows.id, data.id)).get()
    if (!existing) throw new Error("Show not found.")
    if (existing.createdBy !== user.id) throw new Error("You can only delete shows you created.")
    const showEpisodes = await db.select().from(episodes).where(eq(episodes.showId, data.id))
    const mediaKeys: Array<string | null> = [coverKeyFromUrl(existing.artworkUrl)]
    for (const episode of showEpisodes) {
      if (
        episode.audioKind === "r2" &&
        isAllowedAudioKey(episode.audioSource) &&
        episode.audioSource.startsWith("audio/")
      ) {
        mediaKeys.push(episode.audioSource)
      }
      mediaKeys.push(coverKeyFromUrl(episode.artworkUrl))
    }
    await db.delete(shows).where(eq(shows.id, data.id))
    await deleteOwnedMedia(mediaKeys)
    return { ok: true }
  })

export const createEpisodeFn = createServerFn({ method: "POST" })
  .validator(episodeInputSchema)
  .handler(async ({ data }) => {
    const [{ requireUploader }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUploader()
    const db = getDb()
    const show = await db
      .select({ id: shows.id })
      .from(shows)
      .where(eq(shows.id, data.showId))
      .get()
    if (!show) throw new Error("Choose a valid show.")
    const slug = await uniqueEpisodeSlug(data.title)
    const now = new Date()

    let audioSource: string
    let mimeType: string | null = data.mimeType ?? null
    let sizeBytes: number | null = data.sizeBytes ?? null
    if (data.audioKind === "r2") {
      const upload = await db
        .select()
        .from(uploads)
        .where(and(eq(uploads.key, data.audioKey), eq(uploads.userId, user.id)))
        .get()
      if (upload?.status !== "completed") {
        throw new Error("Upload not found. Finish uploading the audio file before publishing.")
      }
      const { env } = await import("cloudflare:workers")
      const object = await env.AUDIO.head(data.audioKey)
      if (!object) throw new Error("The uploaded audio file is missing. Please upload it again.")
      audioSource = data.audioKey
      mimeType = upload.contentType
      sizeBytes = upload.sizeBytes
    } else {
      audioSource = data.audioUrl
    }

    const inserted = await db
      .insert(episodes)
      .values({
        showId: data.showId,
        slug,
        title: data.title,
        description: data.description,
        audioKind: data.audioKind,
        audioSource,
        mimeType,
        sizeBytes,
        durationSeconds: data.durationSeconds,
        publishedAt: new Date(data.publishedAt),
        artworkUrl: data.artworkUrl || null,
        episodeNumber: data.episodeNumber ?? null,
        guid: null,
        license: data.license || null,
        attribution: data.attribution || null,
        createdBy: user.id,
        createdAt: now,
        updatedAt: now,
      })
      .returning({ id: episodes.id, slug: episodes.slug })
    const episode = inserted[0]
    if (!episode) throw new Error("Could not publish the episode.")
    return { id: episode.id, slug: episode.slug }
  })

export const updateEpisodeFn = createServerFn({ method: "POST" })
  .validator(episodeUpdateSchema)
  .handler(async ({ data }) => {
    const [{ requireUploader }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUploader()
    const db = getDb()
    const existing = await db.select().from(episodes).where(eq(episodes.id, data.id)).get()
    if (!existing) throw new Error("Episode not found.")
    if (existing.createdBy !== user.id) throw new Error("You can only edit episodes you published.")
    await db
      .update(episodes)
      .set({
        title: data.title,
        description: data.description,
        publishedAt: new Date(data.publishedAt),
        artworkUrl: data.artworkUrl || null,
        license: data.license || null,
        attribution: data.attribution || null,
        episodeNumber: data.episodeNumber ?? null,
        updatedAt: new Date(),
      })
      .where(eq(episodes.id, data.id))
    const previousCover = coverKeyFromUrl(existing.artworkUrl)
    const nextCover = coverKeyFromUrl(data.artworkUrl)
    if (previousCover && previousCover !== nextCover) await deleteOwnedMedia([previousCover])
    return { id: data.id, slug: existing.slug }
  })

export const deleteEpisodeFn = createServerFn({ method: "POST" })
  .validator(z.object({ id: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const [{ requireUploader }, { getDb }] = await Promise.all([
      import("@/server/session"),
      import("@/server/db"),
    ])
    const user = await requireUploader()
    const db = getDb()
    const existing = await db.select().from(episodes).where(eq(episodes.id, data.id)).get()
    if (!existing) throw new Error("Episode not found.")
    if (existing.createdBy !== user.id)
      throw new Error("You can only delete episodes you published.")
    await db.delete(episodes).where(eq(episodes.id, data.id))
    const mediaKeys: Array<string | null> = [coverKeyFromUrl(existing.artworkUrl)]
    if (
      existing.audioKind === "r2" &&
      existing.audioSource.startsWith("audio/") &&
      isAllowedAudioKey(existing.audioSource)
    ) {
      mediaKeys.push(existing.audioSource)
    }
    await deleteOwnedMedia(mediaKeys)
    return { ok: true }
  })

export const getViewerFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getSessionUser, canUpload } = await import("@/server/session")
  const user = await getSessionUser()
  if (!user) return null
  return { id: user.id, name: user.name, email: user.email, isUploader: canUpload(user) }
})

export const getShowsIndexFn = createServerFn({ method: "GET" }).handler(async () => {
  const [{ getShowsIndexData }, { getRequestOrigin }] = await Promise.all([
    import("@/server/queries"),
    import("@/server/session"),
  ])
  return { ...(await getShowsIndexData()), origin: getRequestOrigin() }
})

export const getQueueFn = createServerFn({ method: "GET" }).handler(async () => {
  const { getSessionUser } = await import("@/server/session")
  const user = await getSessionUser()
  if (!user) return []
  const { getQueueData } = await import("@/server/queries")
  return getQueueData(user.id)
})
