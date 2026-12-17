import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/uploads/$id/complete")({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        const { handleUploadComplete } = await import("@/server/upload-handlers")
        return handleUploadComplete(request, params.id)
      },
    },
  },
})
