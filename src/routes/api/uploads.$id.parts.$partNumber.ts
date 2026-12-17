import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/uploads/$id/parts/$partNumber")({
  server: {
    handlers: {
      PUT: async ({ request, params }) => {
        const { handleUploadPart } = await import("@/server/upload-handlers")
        return handleUploadPart(request, params.id, params.partNumber)
      },
    },
  },
})
