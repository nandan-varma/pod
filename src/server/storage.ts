export const AUDIO_CONTENT_TYPES: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
  "audio/flac": "flac",
  "audio/x-flac": "flac",
}

export const COVER_CONTENT_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/avif": "avif",
  "image/gif": "gif",
}

export const MAX_AUDIO_BYTES = 1024 * 1024 * 1024 // 1 GiB per episode
export const MAX_COVER_BYTES = 5 * 1024 * 1024
/** Multipart chunk size — well under the Workers 100 MB request body limit. */
export const MULTIPART_PART_SIZE = 8 * 1024 * 1024
/** Hard ceiling for a single chunk request (the brief asks for <= 50 MB). */
export const MAX_PART_BYTES = 50 * 1024 * 1024
export const MAX_PARTS = 10_000
export const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable"

export function normalizeContentType(value: string | null | undefined): string {
  return (value ?? "").split(";")[0]?.trim().toLowerCase() ?? ""
}

export function extensionForAudio(contentType: string | null | undefined): string | null {
  return AUDIO_CONTENT_TYPES[normalizeContentType(contentType)] ?? null
}

export function extensionForCover(contentType: string | null | undefined): string | null {
  return COVER_CONTENT_TYPES[normalizeContentType(contentType)] ?? null
}

export function chunkCountFor(sizeBytes: number, partSize: number): number {
  return Math.max(1, Math.ceil(sizeBytes / partSize))
}

/** Exact byte length a given multipart part must have. Returns null when the part number is out of range. */
export function expectedPartLength(
  sizeBytes: number,
  partSize: number,
  partNumber: number,
): number | null {
  if (!Number.isInteger(partNumber) || partNumber < 1) return null
  const totalParts = chunkCountFor(sizeBytes, partSize)
  if (partNumber > totalParts) return null
  if (partNumber < totalParts) return partSize
  return sizeBytes - partSize * (totalParts - 1)
}

export interface UploadPart {
  partNumber: number
  etag: string
}

export function parseStoredParts(json: string): UploadPart[] {
  try {
    const parsed: unknown = JSON.parse(json)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (part): part is UploadPart =>
        typeof part === "object" &&
        part !== null &&
        typeof (part as UploadPart).partNumber === "number" &&
        typeof (part as UploadPart).etag === "string",
    )
  } catch {
    return []
  }
}

const SAFE_KEY = /^[a-zA-Z0-9][a-zA-Z0-9/_.-]*$/

export function isSafeObjectKey(key: string): boolean {
  return (
    key.length > 0 &&
    key.length < 512 &&
    SAFE_KEY.test(key) &&
    !key.includes("..") &&
    !key.includes("//")
  )
}

/** Audio keys: uploaded audio lives under audio/, seeded public-domain recordings under public-domain/. */
export function isAllowedAudioKey(key: string): boolean {
  return (
    isSafeObjectKey(key) &&
    (key.startsWith("audio/") || key.startsWith("public-domain/")) &&
    !key.endsWith("/")
  )
}

export function isAllowedCoverKey(key: string): boolean {
  return isSafeObjectKey(key) && key.startsWith("covers/") && !key.endsWith("/")
}

export function audioKeyFor(id: string, contentType: string, createdAt: number): string {
  const extension = extensionForAudio(contentType) ?? "bin"
  const year = new Date(createdAt).getUTCFullYear()
  return `audio/${year}/${id}.${extension}`
}

export function coverKeyFor(id: string, contentType: string): string {
  const extension = extensionForCover(contentType) ?? "bin"
  return `covers/${id}.${extension}`
}

const AUDIO_MIME_BY_EXTENSION: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  wav: "audio/wav",
  webm: "audio/webm",
  flac: "audio/flac",
}

const IMAGE_MIME_BY_EXTENSION: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
}

export function mimeFromKey(key: string): string {
  const extension = key.split(".").pop()?.toLowerCase() ?? ""
  return (
    AUDIO_MIME_BY_EXTENSION[extension] ??
    IMAGE_MIME_BY_EXTENSION[extension] ??
    "application/octet-stream"
  )
}

/** Strips path components and control characters from a user-supplied filename. */
export function sanitizeFilename(filename: string): string {
  const base = filename.split(/[\\/]/).pop() ?? "audio"
  const cleaned = Array.from(base)
    .filter((char) => {
      const code = char.charCodeAt(0)
      return code > 31 && code !== 127
    })
    .join("")
    .trim()
  return (cleaned.length > 0 ? cleaned : "audio").slice(0, 180)
}
