import { createFileRoute } from "@tanstack/react-router"

function decodeKey(raw: string | undefined): string {
  if (!raw) return ""
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

export const Route = createFileRoute("/api/covers/$")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { serveR2Object } = await import("@/server/serve-object")
        return serveR2Object({ bucket: "cover", key: decodeKey(params._splat), request })
      },
      HEAD: async ({ request, params }) => {
        const { serveR2Object } = await import("@/server/serve-object")
        return serveR2Object({ bucket: "cover", key: decodeKey(params._splat), request })
      },
    },
  },
})
