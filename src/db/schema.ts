import { sql } from "drizzle-orm"
import {
  check,
  index,
  integer,
  primaryKey,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core"

/** Better Auth core tables (email + password, D1 / SQLite). */
export const user = sqliteTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: integer("email_verified", { mode: "boolean" }).notNull().default(false),
  image: text("image"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
})

export const session = sqliteTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    token: text("token").notNull().unique(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [index("session_user_id_idx").on(t.userId)],
)

export const account = sqliteTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: integer("access_token_expires_at", { mode: "timestamp_ms" }),
    refreshTokenExpiresAt: integer("refresh_token_expires_at", { mode: "timestamp_ms" }),
    scope: text("scope"),
    password: text("password"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("account_user_id_idx").on(t.userId)],
)

export const verification = sqliteTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
)

/** Podcast catalogue. */
export const categories = sqliteTable("categories", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
})

export const shows = sqliteTable(
  "shows",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    author: text("author").notNull(),
    description: text("description").notNull().default(""),
    website: text("website"),
    /** Publisher RSS feed this show was imported from; null for shows created in Pod. */
    feedUrl: text("feed_url"),
    license: text("license"),
    attribution: text("attribution"),
    artworkUrl: text("artwork_url"),
    language: text("language").notNull().default("en"),
    explicit: integer("explicit", { mode: "boolean" }).notNull().default(false),
    featured: integer("featured", { mode: "boolean" }).notNull().default(false),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("shows_title_not_blank", sql`length(trim(${t.title})) > 0`),
    check("shows_slug_not_blank", sql`length(trim(${t.slug})) > 0`),
    index("shows_featured_idx").on(t.featured),
    index("shows_created_by_idx").on(t.createdBy),
  ],
)

export const showCategories = sqliteTable(
  "show_categories",
  {
    showId: integer("show_id")
      .notNull()
      .references(() => shows.id, { onDelete: "cascade" }),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.showId, t.categoryId] }),
    index("show_categories_category_idx").on(t.categoryId),
  ],
)

export const episodes = sqliteTable(
  "episodes",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    showId: integer("show_id")
      .notNull()
      .references(() => shows.id, { onDelete: "cascade" }),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    /** "r2": key in the AUDIO bucket. "external": publisher enclosure URL. */
    audioKind: text("audio_kind", { enum: ["r2", "external"] }).notNull(),
    /** R2 object key (audioKind = r2) or external enclosure URL (audioKind = external). */
    audioSource: text("audio_source").notNull(),
    mimeType: text("mime_type"),
    sizeBytes: integer("size_bytes"),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    publishedAt: integer("published_at", { mode: "timestamp_ms" }).notNull(),
    artworkUrl: text("artwork_url"),
    episodeNumber: integer("episode_number"),
    guid: text("guid"),
    license: text("license"),
    attribution: text("attribution"),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("episodes_audio_kind_valid", sql`${t.audioKind} in ('r2', 'external')`),
    check("episodes_audio_source_not_blank", sql`length(trim(${t.audioSource})) > 0`),
    check("episodes_duration_non_negative", sql`${t.durationSeconds} >= 0`),
    check("episodes_title_not_blank", sql`length(trim(${t.title})) > 0`),
    index("episodes_published_at_idx").on(t.publishedAt),
    index("episodes_show_published_idx").on(t.showId, t.publishedAt),
    index("episodes_created_by_idx").on(t.createdBy),
    uniqueIndex("episodes_show_guid_idx").on(t.showId, t.guid),
  ],
)

/** Per-user listening state. */
export const playbackProgress = sqliteTable(
  "playback_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    episodeId: integer("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    positionSeconds: real("position_seconds").notNull().default(0),
    durationSeconds: integer("duration_seconds").notNull().default(0),
    completed: integer("completed", { mode: "boolean" }).notNull().default(false),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.episodeId] }),
    check("playback_position_non_negative", sql`${t.positionSeconds} >= 0`),
    check("playback_duration_non_negative", sql`${t.durationSeconds} >= 0`),
    index("playback_progress_user_updated_idx").on(t.userId, t.updatedAt),
  ],
)

export const showSubscriptions = sqliteTable(
  "show_subscriptions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    showId: integer("show_id")
      .notNull()
      .references(() => shows.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.showId] }),
    index("show_subscriptions_user_created_idx").on(t.userId, t.createdAt),
  ],
)

export const episodeFavorites = sqliteTable(
  "episode_favorites",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    episodeId: integer("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.episodeId] }),
    index("episode_favorites_user_created_idx").on(t.userId, t.createdAt),
  ],
)

export const queueItems = sqliteTable(
  "queue_items",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    episodeId: integer("episode_id")
      .notNull()
      .references(() => episodes.id, { onDelete: "cascade" }),
    position: integer("position").notNull().default(0),
    addedAt: integer("added_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    uniqueIndex("queue_items_user_episode_idx").on(t.userId, t.episodeId),
    index("queue_items_user_position_idx").on(t.userId, t.position),
  ],
)

/** R2 multipart upload sessions so chunked uploads can resume across reloads. */
export const uploads = sqliteTable(
  "uploads",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    key: text("key").notNull().unique(),
    r2UploadId: text("r2_upload_id").notNull(),
    filename: text("filename").notNull(),
    contentType: text("content_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    partSize: integer("part_size").notNull(),
    /** JSON array of { partNumber, etag } for parts already accepted by R2. */
    parts: text("parts").notNull().default("[]"),
    status: text("status", { enum: ["uploading", "completed", "aborted"] })
      .notNull()
      .default("uploading"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [
    check("uploads_size_positive", sql`${t.sizeBytes} > 0`),
    check("uploads_part_size_positive", sql`${t.partSize} > 0`),
    check("uploads_status_valid", sql`${t.status} in ('uploading', 'completed', 'aborted')`),
    index("uploads_user_status_idx").on(t.userId, t.status),
  ],
)

export type Show = typeof shows.$inferSelect
export type Episode = typeof episodes.$inferSelect
export type Category = typeof categories.$inferSelect
export type PlaybackProgress = typeof playbackProgress.$inferSelect
export type UploadRow = typeof uploads.$inferSelect
