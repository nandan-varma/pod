import { env } from "cloudflare:workers"
import { and, eq } from "drizzle-orm"
import { uploads } from "@/db/schema"
import { uploadInitSchema } from "@/lib/validation"
import { getDb } from "@/server/db"
import { errorResponse, jsonResponse, readJsonBody } from "@/server/http"
import {
  audioKeyFor,
  chunkCountFor,
  expectedPartLength,
  extensionForAudio,
  IMMUTABLE_CACHE_CONTROL,
  MAX_AUDIO_BYTES,
  MAX_PART_BYTES,
  MULTIPART_PART_SIZE,
  normalizeContentType,
  parseStoredParts,
  sanitizeFilename,
  type UploadPart,
} from "@/server/storage"
import { authorizeUploader } from "@/server/upload-api"

function firstIssue(error: { issues: Array<{ message: string }> }): string {
  return error.issues[0]?.message ?? "Invalid request."
}

export async function handleUploadInit(request: Request): Promise<Response> {
  const auth = await authorizeUploader(request)
  if (auth.error) return auth.error
  const parsed = uploadInitSchema.safeParse(await readJsonBody(request))
  if (!parsed.success) return errorResponse(400, firstIssue(parsed.error))
  const contentType = normalizeContentType(parsed.data.contentType)
  const extension = extensionForAudio(contentType)
  if (!extension) {
    return errorResponse(400, "Unsupported audio type. Use MP3, M4A, AAC, OGG, WAV, FLAC or WebM.")
  }
  if (parsed.data.sizeBytes > MAX_AUDIO_BYTES) {
    return errorResponse(413, "Audio files are limited to 1 GB.")
  }

  const now = new Date()
  const id = crypto.randomUUID()
  const key = audioKeyFor(id, contentType, now.getTime())
  const filename = sanitizeFilename(parsed.data.filename)
  const partSize = MULTIPART_PART_SIZE

  const multipart = await env.AUDIO.createMultipartUpload(key, {
    httpMetadata: { contentType, cacheControl: IMMUTABLE_CACHE_CONTROL },
    customMetadata: { uploadedBy: auth.user.id, filename },
  })

  const db = getDb()
  await db.insert(uploads).values({
    id,
    userId: auth.user.id,
    key,
    r2UploadId: multipart.uploadId,
    filename,
    contentType,
    sizeBytes: parsed.data.sizeBytes,
    partSize,
    parts: "[]",
    status: "uploading",
    createdAt: now,
    updatedAt: now,
  })

  return jsonResponse(
    {
      id,
      key,
      partSize,
      chunkCount: chunkCountFor(parsed.data.sizeBytes, partSize),
      maxPartBytes: MAX_PART_BYTES,
    },
    { status: 201 },
  )
}

async function loadOwnedUpload(id: string, userId: string) {
  const db = getDb()
  return db
    .select()
    .from(uploads)
    .where(and(eq(uploads.id, id), eq(uploads.userId, userId)))
    .get()
}

export async function handleUploadStatus(request: Request, id: string): Promise<Response> {
  const auth = await authorizeUploader(request)
  if (auth.error) return auth.error
  const row = await loadOwnedUpload(id, auth.user.id)
  if (!row) return errorResponse(404, "Upload not found.")
  return jsonResponse({
    id: row.id,
    key: row.key,
    status: row.status,
    filename: row.filename,
    contentType: row.contentType,
    sizeBytes: row.sizeBytes,
    partSize: row.partSize,
    chunkCount: chunkCountFor(row.sizeBytes, row.partSize),
    parts: parseStoredParts(row.parts),
  })
}

export async function handleUploadAbort(request: Request, id: string): Promise<Response> {
  const auth = await authorizeUploader(request)
  if (auth.error) return auth.error
  const db = getDb()
  const row = await loadOwnedUpload(id, auth.user.id)
  if (!row) return errorResponse(404, "Upload not found.")
  if (row.status === "completed") {
    return errorResponse(409, "Completed uploads cannot be cancelled.")
  }
  if (row.status === "uploading") {
    await env.AUDIO.resumeMultipartUpload(row.key, row.r2UploadId)
      .abort()
      .catch(() => undefined)
    await db
      .update(uploads)
      .set({ status: "aborted", updatedAt: new Date() })
      .where(eq(uploads.id, id))
  }
  return new Response(null, { status: 204 })
}

export async function handleUploadPart(
  request: Request,
  id: string,
  partNumberRaw: string,
): Promise<Response> {
  const auth = await authorizeUploader(request)
  if (auth.error) return auth.error
  const db = getDb()
  const row = await loadOwnedUpload(id, auth.user.id)
  if (!row) return errorResponse(404, "Upload not found.")
  if (row.status === "aborted") return errorResponse(409, "This upload was cancelled.")
  if (row.status === "completed") return errorResponse(409, "This upload is already complete.")

  const partNumber = Number(partNumberRaw)
  const expectedLength = expectedPartLength(row.sizeBytes, row.partSize, partNumber)
  if (expectedLength === null) return errorResponse(400, "Invalid part number for this upload.")

  const declaredLength = Number(request.headers.get("content-length") ?? "0")
  if (Number.isFinite(declaredLength) && declaredLength > MAX_PART_BYTES) {
    return errorResponse(413, "Each upload chunk must be 50 MB or smaller.")
  }
  const buffer = await request.arrayBuffer()
  if (buffer.byteLength > MAX_PART_BYTES) {
    return errorResponse(413, "Each upload chunk must be 50 MB or smaller.")
  }
  if (buffer.byteLength !== expectedLength) {
    return errorResponse(400, `Part ${partNumber} must be exactly ${expectedLength} bytes.`)
  }

  const multipart = env.AUDIO.resumeMultipartUpload(row.key, row.r2UploadId)
  let uploaded: { partNumber: number; etag: string }
  try {
    uploaded = await multipart.uploadPart(partNumber, buffer)
  } catch (error) {
    return errorResponse(502, `Could not store part ${partNumber}: ${(error as Error).message}`)
  }

  const parts = parseStoredParts(row.parts).filter((part) => part.partNumber !== partNumber)
  parts.push({ partNumber: uploaded.partNumber, etag: uploaded.etag })
  parts.sort((a, b) => a.partNumber - b.partNumber)
  await db
    .update(uploads)
    .set({ parts: JSON.stringify(parts), updatedAt: new Date() })
    .where(eq(uploads.id, id))

  return jsonResponse({ partNumber: uploaded.partNumber, etag: uploaded.etag })
}

export async function handleUploadComplete(request: Request, id: string): Promise<Response> {
  const auth = await authorizeUploader(request)
  if (auth.error) return auth.error
  const db = getDb()
  const row = await loadOwnedUpload(id, auth.user.id)
  if (!row) return errorResponse(404, "Upload not found.")
  if (row.status === "aborted") return errorResponse(409, "This upload was cancelled.")
  if (row.status === "completed") {
    return jsonResponse({ key: row.key, status: "completed" })
  }
  const totalParts = chunkCountFor(row.sizeBytes, row.partSize)
  const parts: UploadPart[] = parseStoredParts(row.parts)
  const byNumber = new Map(parts.map((part) => [part.partNumber, part]))
  const ordered: UploadPart[] = []
  for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
    const part = byNumber.get(partNumber)
    if (!part) {
      return errorResponse(
        400,
        `Upload is incomplete: part ${partNumber} of ${totalParts} is missing.`,
      )
    }
    ordered.push(part)
  }

  try {
    await env.AUDIO.resumeMultipartUpload(row.key, row.r2UploadId).complete(ordered)
  } catch (error) {
    return errorResponse(502, `Could not complete the upload: ${(error as Error).message}`)
  }
  await db
    .update(uploads)
    .set({ status: "completed", updatedAt: new Date() })
    .where(eq(uploads.id, id))
  return jsonResponse({ key: row.key, status: "completed" })
}
