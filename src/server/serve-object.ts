import { env } from "cloudflare:workers"
import { etagMatches, parseRangeHeader } from "@/server/range"
import {
  IMMUTABLE_CACHE_CONTROL,
  isAllowedAudioKey,
  isAllowedCoverKey,
  mimeFromKey,
} from "@/server/storage"

interface ServeOptions {
  bucket: "audio" | "cover"
  key: string
  request: Request
}

/** Serves an R2 object with ETag, conditional requests and single-range HTTP Range support (206/416). */
export async function serveR2Object({ bucket, key, request }: ServeOptions): Promise<Response> {
  const method = request.method.toUpperCase()
  if (method !== "GET" && method !== "HEAD") {
    return new Response("Method Not Allowed", { status: 405, headers: { allow: "GET, HEAD" } })
  }
  const allowed = bucket === "audio" ? isAllowedAudioKey(key) : isAllowedCoverKey(key)
  if (!allowed) return new Response("Not Found", { status: 404 })

  const store = env.AUDIO
  const head = await store.head(key)
  if (!head) return new Response("Not Found", { status: 404 })

  const size = head.size
  const etag = head.httpEtag
  const baseHeaders = new Headers({
    "content-type": head.httpMetadata?.contentType ?? mimeFromKey(key),
    "accept-ranges": "bytes",
    etag,
    "cache-control": IMMUTABLE_CACHE_CONTROL,
    "x-content-type-options": "nosniff",
    "content-disposition": "inline",
  })
  if (head.httpMetadata?.contentLanguage) {
    baseHeaders.set("content-language", head.httpMetadata.contentLanguage)
  }
  if (head.uploaded) baseHeaders.set("last-modified", head.uploaded.toUTCString())

  if (etagMatches(request.headers.get("if-none-match"), [etag, head.etag])) {
    return new Response(null, { status: 304, headers: baseHeaders })
  }

  const rangeHeader = request.headers.get("range")
  const parsed = parseRangeHeader(rangeHeader, size)

  if (parsed.kind === "unsatisfiable") {
    const headers = new Headers(baseHeaders)
    headers.set("content-range", `bytes */${size}`)
    headers.delete("content-type")
    return new Response(null, { status: 416, headers })
  }

  if (parsed.kind === "partial") {
    const length = parsed.end - parsed.start + 1
    const headers = new Headers(baseHeaders)
    headers.set("content-range", `bytes ${parsed.start}-${parsed.end}/${size}`)
    headers.set("content-length", String(length))
    if (method === "HEAD") return new Response(null, { status: 206, headers })
    const object = await store.get(key, { range: { offset: parsed.start, length } })
    if (!object || !("body" in object)) {
      return new Response("Not Found", { status: 404 })
    }
    return new Response(object.body, { status: 206, headers })
  }

  const headers = new Headers(baseHeaders)
  headers.set("content-length", String(size))
  if (method === "HEAD") return new Response(null, { status: 200, headers })
  const object = await store.get(key)
  if (!object || !("body" in object)) {
    return new Response("Not Found", { status: 404 })
  }
  return new Response(object.body, { status: 200, headers })
}
