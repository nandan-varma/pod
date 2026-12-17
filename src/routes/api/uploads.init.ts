import { createFileRoute } from "@tanstack/react-router"

export const Route = createFileRoute("/api/uploads/init")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleUploadInit } = await import("@/server/upload-handlers")
        return handleUploadInit(request)
      },
    },
  },
})
