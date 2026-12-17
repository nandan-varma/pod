import { createFileRoute } from "@tanstack/react-router"
import { progressSchema } from "@/lib/validation"

export const Route = createFileRoute("/api/progress")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const [
          { createAuth },
          { getDb },
          { and, eq },
          { playbackProgress },
          { errorResponse, jsonResponse },
        ] = await Promise.all([
          import("@/server/auth"),
          import("@/server/db"),
          import("drizzle-orm"),
          import("@/db/schema"),
          import("@/server/http"),
        ])
        const auth = createAuth()
        const session = await auth.api.getSession({ headers: request.headers })
        const user = (session?.user as { id: string } | undefined) ?? null
        if (!user) return errorResponse(401, "Sign in to sync listening progress.")
        const url = new URL(request.url)
        const episodeId = Number(url.searchParams.get("episodeId"))
        if (!Number.isInteger(episodeId) || episodeId <= 0) {
          return errorResponse(400, "episodeId must be a positive integer.")
        }
        const db = getDb()
        const row = await db
          .select()
          .from(playbackProgress)
          .where(
            and(eq(playbackProgress.userId, user.id), eq(playbackProgress.episodeId, episodeId)),
          )
          .get()
        return jsonResponse({
          progress: row
            ? {
                positionSeconds: row.positionSeconds,
                durationSeconds: row.durationSeconds,
                completed: row.completed,
                updatedAt: row.updatedAt.toISOString(),
              }
            : null,
        })
      },
      POST: async ({ request }) => {
        const [
          { createAuth },
          { getDb },
          { and, eq },
          { episodes, playbackProgress },
          { errorResponse, jsonResponse, readJsonBody },
        ] = await Promise.all([
          import("@/server/auth"),
          import("@/server/db"),
          import("drizzle-orm"),
          import("@/db/schema"),
          import("@/server/http"),
        ])
        const auth = createAuth()
        const session = await auth.api.getSession({ headers: request.headers })
        const user = (session?.user as { id: string } | undefined) ?? null
        if (!user) return errorResponse(401, "Sign in to sync listening progress.")
        const parsed = progressSchema.safeParse(await readJsonBody(request))
        if (!parsed.success) {
          return errorResponse(400, parsed.error.issues[0]?.message ?? "Invalid progress payload.")
        }
        const { episodeId, positionSeconds, durationSeconds, completed } = parsed.data
        const db = getDb()
        const episode = await db
          .select({ id: episodes.id })
          .from(episodes)
          .where(eq(episodes.id, episodeId))
          .get()
        if (!episode) return errorResponse(404, "Episode not found.")
        const existing = await db
          .select({ completed: playbackProgress.completed })
          .from(playbackProgress)
          .where(
            and(eq(playbackProgress.userId, user.id), eq(playbackProgress.episodeId, episodeId)),
          )
          .get()
        const reachedEnd = durationSeconds > 0 && positionSeconds / durationSeconds >= 0.95
        const isCompleted = completed || reachedEnd || existing?.completed === true
        const now = new Date()
        await db
          .insert(playbackProgress)
          .values({
            userId: user.id,
            episodeId,
            positionSeconds,
            durationSeconds: Math.round(durationSeconds),
            completed: isCompleted,
            updatedAt: now,
          })
          .onConflictDoUpdate({
            target: [playbackProgress.userId, playbackProgress.episodeId],
            set: {
              positionSeconds,
              durationSeconds: Math.round(durationSeconds),
              completed: isCompleted,
              updatedAt: now,
            },
          })
        return jsonResponse({ ok: true, completed: isCompleted })
      },
    },
  },
})
