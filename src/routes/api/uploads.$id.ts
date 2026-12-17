import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/uploads/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const { handleUploadStatus } = await import("@/server/upload-handlers")
        return handleUploadStatus(request, params.id)
      },
      DELETE: async ({ request, params }) => {
        const { handleUploadAbort } = await import("@/server/upload-handlers")
        return handleUploadAbort(request, params.id)
      },
    },
  },
})
