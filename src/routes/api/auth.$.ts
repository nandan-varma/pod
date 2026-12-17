import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const { createAuth } = await import("@/server/auth")
        return createAuth().handler(request)
      },
      POST: async ({ request }) => {
        const [{ env }, { createAuth }, { clientIp, errorResponse }] = await Promise.all([
          import("cloudflare:workers"),
          import("@/server/auth"),
          import("@/server/http"),
        ])
        const { success } = await env.AUTH_RATE_LIMIT.limit({ key: clientIp(request) })
        if (!success) {
          return errorResponse(
            429,
            "Too many authentication attempts. Please try again in a minute.",
            {
              headers: { "retry-after": "60" },
            },
          )
        }
        return createAuth().handler(request)
      },
    },
  },
})
