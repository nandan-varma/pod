import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/search")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const [{ jsonResponse }, { searchCatalogue }] = await Promise.all([
          import("@/server/http"),
          import("@/server/queries"),
        ])
        const url = new URL(request.url)
        const query = (url.searchParams.get("q") ?? "").slice(0, 120)
        const limitRaw = Number(url.searchParams.get("limit") ?? "20")
        const limit = Number.isFinite(limitRaw)
          ? Math.min(Math.max(Math.round(limitRaw), 1), 40)
          : 20
        if (query.trim().length === 0) return jsonResponse({ results: [] })
        const results = await searchCatalogue(query, limit)
        return jsonResponse({ results })
      },
    },
  },
})
