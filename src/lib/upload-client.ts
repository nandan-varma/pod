export interface UploadProgress {
  loadedBytes: number
  totalBytes: number
  partNumber: number
  chunkCount: number
  resumed: boolean
}

export interface UploadedAudio {
  uploadId: string
  key: string
  sizeBytes: number
  contentType: string
}

interface UploadPart {
  partNumber: number
  etag: string
}

interface StoredSession {
  fingerprint: string
  uploadId: string
  key: string
  partSize: number
  chunkCount: number
  filename: string
}

const SESSION_KEY = "pod-upload-session"

const EXTENSION_TYPES: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  mp4: "audio/mp4",
  aac: "audio/aac",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  wav: "audio/wav",
  flac: "audio/flac",
  webm: "audio/webm",
}

export function audioContentTypeFor(file: Pick<File, "name" | "type">): string {
  const explicit = file.type.toLowerCase()
  if (explicit && explicit !== "application/octet-stream") return explicit
  const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
  return EXTENSION_TYPES[extension] ?? "application/octet-stream"
}

export function fileFingerprint(file: Pick<File, "name" | "size" | "lastModified">): string {
  return `${file.name}:${file.size}:${file.lastModified}`
}

function readStoredSession(): StoredSession | null {
  if (typeof window === "undefined") return null
  try {
    const raw = window.localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSession>
    if (
      typeof parsed.fingerprint === "string" &&
      typeof parsed.uploadId === "string" &&
      typeof parsed.key === "string" &&
      typeof parsed.partSize === "number" &&
      typeof parsed.chunkCount === "number"
    ) {
      return {
        fingerprint: parsed.fingerprint,
        uploadId: parsed.uploadId,
        key: parsed.key,
        partSize: parsed.partSize,
        chunkCount: parsed.chunkCount,
        filename: parsed.filename ?? "",
      }
    }
    return null
  } catch {
    return null
  }
}

function writeStoredSession(session: StoredSession): void {
  try {
    window.localStorage.setItem(SESSION_KEY, JSON.stringify(session))
  } catch {
    // ignore storage failures — upload still proceeds
  }
}

function clearStoredSession(): void {
  try {
    window.localStorage.removeItem(SESSION_KEY)
  } catch {
    // ignore
  }
}

/** Returns the id of an unfinished upload for this exact file, if one can be resumed. */
export function resumableUploadIdFor(
  file: Pick<File, "name" | "size" | "lastModified">,
): string | null {
  const session = readStoredSession()
  if (!session) return null
  return session.fingerprint === fileFingerprint(file) ? session.uploadId : null
}

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const body = (await response.json()) as { error?: string }
    if (body.error) return body.error
  } catch {
    // ignore
  }
  return fallback
}

async function uploadPartRequest(
  uploadId: string,
  partNumber: number,
  chunk: Blob,
  signal?: AbortSignal,
): Promise<UploadPart> {
  const response = await fetch(`/api/uploads/${uploadId}/parts/${partNumber}`, {
    method: "PUT",
    body: chunk,
    headers: { "content-type": "application/octet-stream" },
    credentials: "same-origin",
    signal,
  })
  if (!response.ok) {
    throw new Error(await readError(response, `Part ${partNumber} failed to upload.`))
  }
  return (await response.json()) as UploadPart
}

export async function cancelUpload(uploadId: string): Promise<void> {
  await fetch(`/api/uploads/${uploadId}`, { method: "DELETE", credentials: "same-origin" }).catch(
    () => undefined,
  )
  const stored = readStoredSession()
  if (stored?.uploadId === uploadId) clearStoredSession()
}

/**
 * Uploads an audio file with R2 multipart uploads: initialise (or resume), PUT each chunk,
 * then complete. Throws AbortError when the signal aborts, keeping the session resumable.
 */
export async function uploadAudioFile(
  file: File,
  options: { onProgress?: (progress: UploadProgress) => void; signal?: AbortSignal } = {},
): Promise<UploadedAudio> {
  const { onProgress, signal } = options
  const contentType = audioContentTypeFor(file)
  const fingerprint = fileFingerprint(file)
  let uploadId: string
  let key: string
  let partSize: number
  let chunkCount: number
  let uploadedParts = new Map<number, UploadPart>()
  let resumed = false

  const existing = readStoredSession()
  if (existing && existing.fingerprint === fingerprint) {
    const statusResponse = await fetch(`/api/uploads/${existing.uploadId}`, {
      credentials: "same-origin",
      signal,
    })
    if (statusResponse.ok) {
      const status = (await statusResponse.json()) as {
        status: string
        key: string
        partSize: number
        chunkCount: number
        parts: UploadPart[]
      }
      if (status.status === "uploading" && status.chunkCount === existing.chunkCount) {
        uploadId = existing.uploadId
        key = status.key
        partSize = status.partSize
        chunkCount = status.chunkCount
        uploadedParts = new Map(status.parts.map((part) => [part.partNumber, part]))
        resumed = uploadedParts.size > 0
      } else {
        clearStoredSession()
        return await startUpload()
      }
    } else {
      clearStoredSession()
      return await startUpload()
    }
  } else {
    return await startUpload()
  }

  return await continueUpload()

  async function startUpload(): Promise<UploadedAudio> {
    const initResponse = await fetch("/api/uploads/init", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ filename: file.name, contentType, sizeBytes: file.size }),
      credentials: "same-origin",
      signal,
    })
    if (!initResponse.ok) {
      throw new Error(await readError(initResponse, "Could not start the upload."))
    }
    const init = (await initResponse.json()) as {
      id: string
      key: string
      partSize: number
      chunkCount: number
    }
    uploadId = init.id
    key = init.key
    partSize = init.partSize
    chunkCount = init.chunkCount
    uploadedParts = new Map()
    writeStoredSession({ fingerprint, uploadId, key, partSize, chunkCount, filename: file.name })
    return await continueUpload()
  }

  async function continueUpload(): Promise<UploadedAudio> {
    let loadedBytes = 0
    for (const part of uploadedParts.values()) {
      const start = (part.partNumber - 1) * partSize
      loadedBytes += Math.min(partSize, Math.max(file.size - start, 0))
    }
    onProgress?.({ loadedBytes, totalBytes: file.size, partNumber: 0, chunkCount, resumed })

    for (let partNumber = 1; partNumber <= chunkCount; partNumber++) {
      if (signal?.aborted) throw new DOMException("Upload cancelled", "AbortError")
      if (uploadedParts.has(partNumber)) continue
      const start = (partNumber - 1) * partSize
      const end = Math.min(start + partSize, file.size)
      const chunk = file.slice(start, end)
      const part = await uploadPartRequest(uploadId, partNumber, chunk, signal)
      uploadedParts.set(part.partNumber, part)
      loadedBytes += chunk.size
      onProgress?.({
        loadedBytes,
        totalBytes: file.size,
        partNumber,
        chunkCount,
        resumed,
      })
    }

    const completeResponse = await fetch(`/api/uploads/${uploadId}/complete`, {
      method: "POST",
      credentials: "same-origin",
      signal,
    })
    if (!completeResponse.ok) {
      throw new Error(await readError(completeResponse, "Could not finalize the upload."))
    }
    clearStoredSession()
    return { uploadId, key, sizeBytes: file.size, contentType }
  }
}

/** Reads an audio duration (seconds, rounded) in the browser from a File or URL. */
export function probeAudioDuration(source: File | string): Promise<number> {
  return new Promise((resolve, reject) => {
    const audio = new Audio()
    audio.preload = "metadata"
    let objectUrl: string | null = null
    const cleanup = () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      audio.removeAttribute("src")
      audio.load()
    }
    const timer = window.setTimeout(() => {
      cleanup()
      reject(new Error("Timed out while reading the audio file."))
    }, 20_000)
    audio.onloadedmetadata = () => {
      window.clearTimeout(timer)
      const duration = Number.isFinite(audio.duration) ? Math.round(audio.duration) : 0
      cleanup()
      if (duration > 0) resolve(duration)
      else reject(new Error("Could not determine the audio duration."))
    }
    audio.onerror = () => {
      window.clearTimeout(timer)
      cleanup()
      reject(new Error("Could not read this audio source."))
    }
    if (typeof source === "string") {
      audio.src = source
    } else {
      objectUrl = URL.createObjectURL(source)
      audio.src = objectUrl
    }
  })
}
