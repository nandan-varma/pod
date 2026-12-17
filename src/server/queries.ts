import { env } from "cloudflare:workers"
import { buildFtsQuery } from "@/lib/search-query"
import type {
  CategoryDTO,
  CategoryWithCount,
  ContinueItem,
  EpisodePageData,
  EpisodeSummary,
  HomeData,
  LibraryData,
  QueueItem,
  SearchResult,
  ShowPageData,
  ShowSummary,
  UploaderData,
} from "@/lib/types"
import { canUpload } from "@/server/session"

interface EpisodeRow {
  id: number
  slug: string
  show_id: number
  title: string
  description: string
  audio_kind: "r2" | "external"
  audio_source: string
  duration_seconds: number
  published_at: number
  artwork_url: string | null
  license: string | null
  attribution: string | null
  episode_number: number | null
  created_by: string | null
  show_title: string
  show_slug: string
  show_artwork_url: string | null
}

interface ShowRow {
  id: number
  slug: string
  title: string
  author: string
  description: string
  website: string | null
  feed_url: string | null
  license: string | null
  attribution: string | null
  artwork_url: string | null
  featured: number
  created_by: string | null
  episode_count: number
  latest_episode_at: number | null
}

const EPISODE_COLUMNS = `e.id, e.slug, e.show_id, e.title, e.description, e.audio_kind, e.audio_source,
  e.duration_seconds, e.published_at, e.artwork_url, e.license, e.attribution, e.episode_number, e.created_by,
  s.title AS show_title, s.slug AS show_slug, s.artwork_url AS show_artwork_url`

const SHOW_SELECT = `SELECT s.id, s.slug, s.title, s.author, s.description, s.website, s.feed_url, s.license,
  s.attribution, s.artwork_url, s.featured, s.created_by,
  (SELECT COUNT(*) FROM episodes e WHERE e.show_id = s.id) AS episode_count,
  (SELECT MAX(e.published_at) FROM episodes e WHERE e.show_id = s.id) AS latest_episode_at
  FROM shows s`

function audioUrlFor(kind: "r2" | "external", source: string): string {
  return kind === "r2" ? `/api/audio/${source}` : source
}

function mapEpisode(row: EpisodeRow, userId: string | null): EpisodeSummary {
  return {
    id: row.id,
    slug: row.slug,
    showId: row.show_id,
    title: row.title,
    description: row.description,
    showTitle: row.show_title,
    showSlug: row.show_slug,
    artworkUrl: row.artwork_url ?? row.show_artwork_url,
    ownArtworkUrl: row.artwork_url,
    durationSeconds: row.duration_seconds,
    publishedAt: new Date(row.published_at).toISOString(),
    audioKind: row.audio_kind,
    audioUrl: audioUrlFor(row.audio_kind, row.audio_source),
    license: row.license,
    attribution: row.attribution,
    episodeNumber: row.episode_number,
    ...(userId && row.created_by === userId ? { createdByMe: true } : {}),
  }
}

async function attachCategories(rows: ShowRow[]): Promise<ShowSummary[]> {
  if (rows.length === 0) return []
  const ids = rows.map((row) => row.id)
  const placeholders = ids.map(() => "?").join(", ")
  const categoryRows = await env.DB.prepare(
    `SELECT sc.show_id, c.slug, c.name FROM show_categories sc
     JOIN categories c ON c.id = sc.category_id
     WHERE sc.show_id IN (${placeholders}) ORDER BY c.name`,
  )
    .bind(...ids)
    .all<{ show_id: number; slug: string; name: string }>()
  const byShow = new Map<number, CategoryDTO[]>()
  for (const row of categoryRows.results ?? []) {
    const list = byShow.get(row.show_id) ?? []
    list.push({ slug: row.slug, name: row.name })
    byShow.set(row.show_id, list)
  }
  return rows.map((row) => ({
    id: row.id,
    slug: row.slug,
    title: row.title,
    author: row.author,
    description: row.description,
    website: row.website,
    feedUrl: row.feed_url,
    license: row.license,
    attribution: row.attribution,
    artworkUrl: row.artwork_url,
    featured: row.featured === 1,
    episodeCount: row.episode_count,
    latestEpisodeAt: row.latest_episode_at ? new Date(row.latest_episode_at).toISOString() : null,
    categories: byShow.get(row.id) ?? [],
  }))
}

async function getContinueListening(userId: string, limit: number): Promise<ContinueItem[]> {
  const result = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS}, p.position_seconds, p.completed, p.updated_at AS progress_updated_at
     FROM playback_progress p
     JOIN episodes e ON e.id = p.episode_id
     JOIN shows s ON s.id = e.show_id
     WHERE p.user_id = ? AND p.completed = 0 AND p.position_seconds >= 3
     ORDER BY p.updated_at DESC, e.id DESC
     LIMIT ?`,
  )
    .bind(userId, limit)
    .all<
      EpisodeRow & { position_seconds: number; completed: number; progress_updated_at: number }
    >()
  return (result.results ?? []).map((row) => ({
    ...mapEpisode(row, userId),
    positionSeconds: row.position_seconds,
    completed: row.completed === 1,
    progressUpdatedAt: new Date(row.progress_updated_at).toISOString(),
  }))
}

export async function getHomeData(userId: string | null): Promise<HomeData> {
  const featuredRows = await env.DB.prepare(
    `${SHOW_SELECT} WHERE s.featured = 1 ORDER BY s.id`,
  ).all<ShowRow>()
  const featuredShows = await attachCategories(featuredRows.results ?? [])

  const heroRow = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS} FROM episodes e JOIN shows s ON s.id = e.show_id
     WHERE s.featured = 1 ORDER BY e.published_at DESC, e.id DESC LIMIT 1`,
  ).first<EpisodeRow>()

  const latestRows = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS} FROM episodes e JOIN shows s ON s.id = e.show_id
     ORDER BY e.published_at DESC, e.id DESC LIMIT 12`,
  ).all<EpisodeRow>()

  const categoryRows = await env.DB.prepare(
    `SELECT c.slug, c.name, COUNT(sc.show_id) AS show_count
     FROM categories c LEFT JOIN show_categories sc ON sc.category_id = c.id
     GROUP BY c.id ORDER BY c.name`,
  ).all<{ slug: string; name: string; show_count: number }>()

  const statsRow = await env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM shows) AS shows, (SELECT COUNT(*) FROM episodes) AS episodes`,
  ).first<{ shows: number; episodes: number }>()

  const continueListening = userId ? await getContinueListening(userId, 10) : []

  const categories: CategoryWithCount[] = (categoryRows.results ?? [])
    .filter((row) => row.show_count > 0)
    .map((row) => ({ slug: row.slug, name: row.name, showCount: row.show_count }))

  return {
    hero: heroRow ? mapEpisode(heroRow, userId) : null,
    featuredShows,
    latestEpisodes: (latestRows.results ?? []).map((row) => mapEpisode(row, userId)),
    categories,
    continueListening,
    stats: { shows: statsRow?.shows ?? 0, episodes: statsRow?.episodes ?? 0 },
  }
}

export async function getShowPageData(
  slug: string,
  user: { id: string; email: string } | null,
): Promise<ShowPageData | null> {
  const showRow = await env.DB.prepare(`${SHOW_SELECT} WHERE s.slug = ?`)
    .bind(slug)
    .first<ShowRow>()
  if (!showRow) return null
  const [show] = await attachCategories([showRow])
  if (!show) return null
  const episodeRows = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS} FROM episodes e JOIN shows s ON s.id = e.show_id
     WHERE e.show_id = ? ORDER BY e.published_at DESC, e.id DESC`,
  )
    .bind(show.id)
    .all<EpisodeRow>()
  let isSubscribed = false
  if (user) {
    const subscription = await env.DB.prepare(
      "SELECT 1 AS found FROM show_subscriptions WHERE user_id = ? AND show_id = ?",
    )
      .bind(user.id, show.id)
      .first<{ found: number }>()
    isSubscribed = Boolean(subscription)
  }
  return {
    show,
    episodes: (episodeRows.results ?? []).map((row) => mapEpisode(row, user?.id ?? null)),
    isSubscribed,
    isUploader: canUpload(user),
  }
}

export async function getEpisodePageData(
  slug: string,
  user: { id: string; email: string } | null,
): Promise<EpisodePageData | null> {
  const episodeRow = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS} FROM episodes e JOIN shows s ON s.id = e.show_id WHERE e.slug = ?`,
  )
    .bind(slug)
    .first<EpisodeRow>()
  if (!episodeRow) return null
  const showRow = await env.DB.prepare(`${SHOW_SELECT} WHERE s.id = ?`)
    .bind(episodeRow.show_id)
    .first<ShowRow>()
  if (!showRow) return null
  const [show] = await attachCategories([showRow])
  if (!show) return null
  const moreRows = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS} FROM episodes e JOIN shows s ON s.id = e.show_id
     WHERE e.show_id = ? AND e.id != ? ORDER BY e.published_at DESC, e.id DESC LIMIT 8`,
  )
    .bind(show.id, episodeRow.id)
    .all<EpisodeRow>()

  let isFavorite = false
  let inQueue = false
  let progress: { positionSeconds: number; completed: boolean } | null = null
  if (user) {
    const [favorite, queued, saved] = await Promise.all([
      env.DB.prepare(
        "SELECT 1 AS found FROM episode_favorites WHERE user_id = ? AND episode_id = ?",
      )
        .bind(user.id, episodeRow.id)
        .first<{ found: number }>(),
      env.DB.prepare("SELECT 1 AS found FROM queue_items WHERE user_id = ? AND episode_id = ?")
        .bind(user.id, episodeRow.id)
        .first<{ found: number }>(),
      env.DB.prepare(
        "SELECT position_seconds, completed FROM playback_progress WHERE user_id = ? AND episode_id = ?",
      )
        .bind(user.id, episodeRow.id)
        .first<{ position_seconds: number; completed: number }>(),
    ])
    isFavorite = Boolean(favorite)
    inQueue = Boolean(queued)
    progress = saved
      ? { positionSeconds: saved.position_seconds, completed: saved.completed === 1 }
      : null
  }
  const episode = mapEpisode(episodeRow, user?.id ?? null)
  return {
    episode,
    show,
    moreFromShow: (moreRows.results ?? []).map((row) => mapEpisode(row, user?.id ?? null)),
    isFavorite,
    inQueue,
    progress,
    isUploader: canUpload(user),
    isOwner: Boolean(user && episodeRow.created_by === user.id),
  }
}

export async function getLibraryData(userId: string): Promise<LibraryData> {
  const [continueListening, favoriteRows, subscriptionRows, queueRows] = await Promise.all([
    getContinueListening(userId, 30),
    env.DB.prepare(
      `SELECT ${EPISODE_COLUMNS} FROM episode_favorites f
       JOIN episodes e ON e.id = f.episode_id JOIN shows s ON s.id = e.show_id
       WHERE f.user_id = ? ORDER BY f.created_at DESC LIMIT 50`,
    )
      .bind(userId)
      .all<EpisodeRow>(),
    env.DB.prepare(
      `${SHOW_SELECT} JOIN show_subscriptions sub ON sub.show_id = s.id
       WHERE sub.user_id = ? ORDER BY sub.created_at DESC LIMIT 50`,
    )
      .bind(userId)
      .all<ShowRow>(),
    env.DB.prepare(
      `SELECT ${EPISODE_COLUMNS}, q.position AS queue_position FROM queue_items q
       JOIN episodes e ON e.id = q.episode_id JOIN shows s ON s.id = e.show_id
       WHERE q.user_id = ? ORDER BY q.position ASC, q.added_at ASC LIMIT 100`,
    )
      .bind(userId)
      .all<EpisodeRow & { queue_position: number }>(),
  ])
  const favorites = (favoriteRows.results ?? []).map((row) => mapEpisode(row, userId))
  const subscriptions = await attachCategories(subscriptionRows.results ?? [])
  const queue: QueueItem[] = (queueRows.results ?? []).map((row) => ({
    ...mapEpisode(row, userId),
    queuePosition: row.queue_position,
  }))
  return { continueListening, favorites, subscriptions, queue }
}

export async function searchCatalogue(rawQuery: string, limit = 20): Promise<SearchResult[]> {
  const match = buildFtsQuery(rawQuery)
  if (!match) return []
  const cappedLimit = Math.min(Math.max(limit, 1), 40)
  const ftsRows = await env.DB.prepare(
    `SELECT entity_type, entity_id, slug, title, description,
            bm25(search_fts, 0, 0, 0, 6.0, 1.0) AS rank
     FROM search_fts WHERE search_fts MATCH ?
     ORDER BY rank ASC LIMIT ?`,
  )
    .bind(match, cappedLimit)
    .all<{
      entity_type: "show" | "episode"
      entity_id: string
      slug: string
      title: string
      description: string
      rank: number
    }>()
  const rows = ftsRows.results ?? []
  if (rows.length === 0) return []

  const showIds = rows
    .filter((row) => row.entity_type === "show")
    .map((row) => Number(row.entity_id))
  const episodeIds = rows
    .filter((row) => row.entity_type === "episode")
    .map((row) => Number(row.entity_id))

  const showMeta = new Map<number, { author: string; artworkUrl: string | null }>()
  if (showIds.length > 0) {
    const placeholders = showIds.map(() => "?").join(", ")
    const result = await env.DB.prepare(
      `SELECT id, author, artwork_url FROM shows WHERE id IN (${placeholders})`,
    )
      .bind(...showIds)
      .all<{ id: number; author: string; artwork_url: string | null }>()
    for (const row of result.results ?? []) {
      showMeta.set(row.id, { author: row.author, artworkUrl: row.artwork_url })
    }
  }

  const episodeMeta = new Map<
    number,
    { durationSeconds: number; publishedAt: number; showTitle: string; artworkUrl: string | null }
  >()
  if (episodeIds.length > 0) {
    const placeholders = episodeIds.map(() => "?").join(", ")
    const result = await env.DB.prepare(
      `SELECT e.id, e.duration_seconds, e.published_at, e.artwork_url, s.title AS show_title, s.artwork_url AS show_artwork_url
       FROM episodes e JOIN shows s ON s.id = e.show_id WHERE e.id IN (${placeholders})`,
    )
      .bind(...episodeIds)
      .all<{
        id: number
        duration_seconds: number
        published_at: number
        artwork_url: string | null
        show_title: string
        show_artwork_url: string | null
      }>()
    for (const row of result.results ?? []) {
      episodeMeta.set(row.id, {
        durationSeconds: row.duration_seconds,
        publishedAt: row.published_at,
        showTitle: row.show_title,
        artworkUrl: row.artwork_url ?? row.show_artwork_url,
      })
    }
  }

  const results: SearchResult[] = []
  for (const row of rows) {
    const id = Number(row.entity_id)
    if (row.entity_type === "show") {
      const meta = showMeta.get(id)
      if (!meta) continue
      results.push({
        type: "show",
        id,
        slug: row.slug,
        title: row.title,
        subtitle: `Show · ${meta.author}`,
        description: row.description,
        artworkUrl: meta.artworkUrl,
        durationSeconds: null,
        publishedAt: null,
        rank: row.rank,
      })
    } else {
      const meta = episodeMeta.get(id)
      if (!meta) continue
      results.push({
        type: "episode",
        id,
        slug: row.slug,
        title: row.title,
        subtitle: `Episode · ${meta.showTitle}`,
        description: row.description,
        artworkUrl: meta.artworkUrl,
        durationSeconds: meta.durationSeconds,
        publishedAt: new Date(meta.publishedAt).toISOString(),
        rank: row.rank,
      })
    }
  }
  return results
}

export async function getUploaderData(userId: string): Promise<UploaderData> {
  const [episodeRows, showRows] = await Promise.all([
    env.DB.prepare(
      `SELECT ${EPISODE_COLUMNS} FROM episodes e JOIN shows s ON s.id = e.show_id
       WHERE e.created_by = ? ORDER BY e.published_at DESC, e.id DESC`,
    )
      .bind(userId)
      .all<EpisodeRow>(),
    env.DB.prepare(`${SHOW_SELECT} WHERE s.created_by = ? ORDER BY s.created_at DESC`)
      .bind(userId)
      .all<ShowRow>(),
  ])
  return {
    episodes: (episodeRows.results ?? []).map((row) => mapEpisode(row, userId)),
    shows: await attachCategories(showRows.results ?? []),
  }
}

export async function getEpisodeProgressForUser(
  userId: string,
  episodeId: number,
): Promise<{ positionSeconds: number; completed: boolean } | null> {
  const row = await env.DB.prepare(
    "SELECT position_seconds, completed FROM playback_progress WHERE user_id = ? AND episode_id = ?",
  )
    .bind(userId, episodeId)
    .first<{ position_seconds: number; completed: number }>()
  return row ? { positionSeconds: row.position_seconds, completed: row.completed === 1 } : null
}

export async function getEpisodeIdBySlug(slug: string): Promise<number | null> {
  const row = await env.DB.prepare("SELECT id FROM episodes WHERE slug = ?")
    .bind(slug)
    .first<{ id: number }>()
  return row?.id ?? null
}

export async function getUploaderFormsData() {
  const [showRows, categoryRows] = await Promise.all([
    env.DB.prepare(`${SHOW_SELECT} ORDER BY s.featured DESC, s.title ASC`).all<ShowRow>(),
    env.DB.prepare("SELECT slug, name FROM categories ORDER BY name").all<CategoryDTO>(),
  ])
  return {
    shows: (await attachCategories(showRows.results ?? [])).map((show) => ({
      id: show.id,
      slug: show.slug,
      title: show.title,
      artworkUrl: show.artworkUrl,
    })),
    categories: categoryRows.results ?? [],
  }
}

export async function getShowsIndexData(): Promise<{
  shows: ShowSummary[]
  categories: CategoryWithCount[]
}> {
  const [showRows, categoryRows] = await Promise.all([
    env.DB.prepare(
      `${SHOW_SELECT} ORDER BY s.featured DESC, s.title COLLATE NOCASE ASC`,
    ).all<ShowRow>(),
    env.DB.prepare(
      `SELECT c.slug, c.name, COUNT(sc.show_id) AS show_count
       FROM categories c LEFT JOIN show_categories sc ON sc.category_id = c.id
       GROUP BY c.id ORDER BY c.name`,
    ).all<{ slug: string; name: string; show_count: number }>(),
  ])
  return {
    shows: await attachCategories(showRows.results ?? []),
    categories: (categoryRows.results ?? [])
      .filter((row) => row.show_count > 0)
      .map((row) => ({ slug: row.slug, name: row.name, showCount: row.show_count })),
  }
}

export async function getQueueData(userId: string): Promise<QueueItem[]> {
  const queueRows = await env.DB.prepare(
    `SELECT ${EPISODE_COLUMNS}, q.position AS queue_position FROM queue_items q
     JOIN episodes e ON e.id = q.episode_id JOIN shows s ON s.id = e.show_id
     WHERE q.user_id = ? ORDER BY q.position ASC, q.added_at ASC LIMIT 100`,
  )
    .bind(userId)
    .all<EpisodeRow & { queue_position: number }>()
  return (queueRows.results ?? []).map((row) => ({
    ...mapEpisode(row, userId),
    queuePosition: row.queue_position,
  }))
}
