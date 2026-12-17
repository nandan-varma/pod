import { createFileRoute } from "@tanstack/react-router"

function sniffImageType(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)
    return "image/jpeg"
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return "image/png"
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === "RIFF" &&
    String.fromCharCode(...bytes.slice(8, 12)) === "WEBP"
  ) {
    return "image/webp"
  }
  if (bytes.length >= 6 && String.fromCharCode(...bytes.slice(0, 4)) === "GIF8") return "image/gif"
  const brand = bytes.length >= 12 ? String.fromCharCode(...bytes.slice(4, 12)) : ""
  if (brand.startsWith("ftypavi") || brand.startsWith("ftypavis")) return "image/avif"
  return null
}

export const Route = createFileRoute("/api/cover")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const [{ authorizeUploader }, { errorResponse, jsonResponse }, storage, { env }] =
          await Promise.all([
            import("@/server/upload-api"),
            import("@/server/http"),
            import("@/server/storage"),
            import("cloudflare:workers"),
          ])
        const {
          MAX_COVER_BYTES,
          extensionForCover,
          normalizeContentType,
          coverKeyFor,
          IMMUTABLE_CACHE_CONTROL,
        } = storage
        const auth = await authorizeUploader(request)
        if (auth.error) return auth.error

        const contentType = normalizeContentType(request.headers.get("content-type"))
        const extension = extensionForCover(contentType)
        if (!extension) {
          return errorResponse(
            400,
            "Unsupported cover image type. Use JPEG, PNG, WebP, AVIF or GIF.",
          )
        }
        const contentLength = Number(request.headers.get("content-length") ?? "0")
        if (Number.isFinite(contentLength) && contentLength > MAX_COVER_BYTES) {
          return errorResponse(413, "Cover images must be 5 MB or smaller.")
        }
        const buffer = new Uint8Array(await request.arrayBuffer())
        if (buffer.byteLength === 0) return errorResponse(400, "The uploaded image is empty.")
        if (buffer.byteLength > MAX_COVER_BYTES) {
          return errorResponse(413, "Cover images must be 5 MB or smaller.")
        }
        const sniffed = sniffImageType(buffer)
        if (sniffed !== contentType) {
          return errorResponse(400, "The file contents do not match the declared image type.")
        }
        const id = crypto.randomUUID()
        const key = coverKeyFor(id, contentType)
        await env.AUDIO.put(key, buffer, {
          httpMetadata: { contentType, cacheControl: IMMUTABLE_CACHE_CONTROL },
          customMetadata: { uploadedBy: auth.user.id },
        })
        return jsonResponse({ key, url: `/api/covers/${key}` }, { status: 201 })
      },
    },
  },
})
