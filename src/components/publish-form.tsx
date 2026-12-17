import { useNavigate } from "@tanstack/react-router"
import { AlertCircle, AudioLines, FileAudio, Link2, Loader2, Pause, Upload, X } from "lucide-react"
import { type DragEvent, useRef, useState } from "react"
import { toast } from "sonner"
import { CoverPicker } from "@/components/cover-picker"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Progress } from "@/components/ui/progress"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { formatBytes, formatDuration } from "@/lib/format"
import {
  audioContentTypeFor,
  probeAudioDuration,
  resumableUploadIdFor,
  type UploadProgress,
  uploadAudioFile,
} from "@/lib/upload-client"
import { episodeInputSchema, showInputSchema } from "@/lib/validation"
import { createEpisodeFn, createShowFn } from "@/server/functions"

interface PublishFormProps {
  shows: Array<{ id: number; slug: string; title: string; artworkUrl: string | null }>
  categories: Array<{ slug: string; name: string }>
}

function todayIsoDate(): string {
  const now = new Date()
  const offset = now.getTimezoneOffset() * 60_000
  return new Date(now.getTime() - offset).toISOString().slice(0, 10)
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null
  return (
    <p id={id} className="text-xs font-medium text-destructive">
      {message}
    </p>
  )
}

function parseDurationInput(value: string): number | undefined {
  const digits = value.replace(/[^0-9]/g, "")
  if (!digits) return undefined
  return Number(digits)
}

export function PublishForm({ shows, categories }: PublishFormProps) {
  const navigate = useNavigate()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const [mode, setMode] = useState<"upload" | "url">("upload")
  const [showId, setShowId] = useState<string>(shows[0] ? String(shows[0].id) : "new")
  const [newShowTitle, setNewShowTitle] = useState("")
  const [newShowAuthor, setNewShowAuthor] = useState("")
  const [newShowCategory, setNewShowCategory] = useState(categories[0]?.slug ?? "")

  const [file, setFile] = useState<File | null>(null)
  const [fileDuration, setFileDuration] = useState<number | null>(null)
  const [probingFile, setProbingFile] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)
  const [resumable, setResumable] = useState<string | null>(null)
  const [dragOver, setDragOver] = useState(false)

  const [audioUrl, setAudioUrl] = useState("")
  const [urlDuration, setUrlDuration] = useState<number | null>(null)
  const [probingUrl, setProbingUrl] = useState(false)

  const [title, setTitle] = useState("")
  const [description, setDescription] = useState("")
  const [publishedDate, setPublishedDate] = useState(todayIsoDate)
  const [episodeNumber, setEpisodeNumber] = useState("")
  const [license, setLicense] = useState("")
  const [attribution, setAttribution] = useState("")
  const [artworkUrl, setArtworkUrl] = useState<string | null>(null)

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState<UploadProgress | null>(null)

  const selectFile = async (selected: File | undefined | null) => {
    if (!selected) return
    setFileError(null)
    setFileDuration(null)
    setProgress(null)
    const contentType = audioContentTypeFor(selected)
    const looksAudio =
      contentType.startsWith("audio/") ||
      /\.(mp3|m4a|mp4|aac|ogg|oga|wav|flac|webm)$/i.test(selected.name)
    if (!looksAudio) {
      setFileError(
        "That doesn't look like an audio file. Use MP3, M4A, AAC, OGG, WAV, FLAC or WebM.",
      )
      return
    }
    if (selected.size > 1024 * 1024 * 1024) {
      setFileError("Audio files are limited to 1 GB.")
      return
    }
    setFile(selected)
    setResumable(resumableUploadIdFor(selected))
    setProbingFile(true)
    try {
      const duration = await probeAudioDuration(selected)
      setFileDuration(duration)
    } catch {
      setFileError(
        "We couldn't read the duration of this file. It may be corrupted or unsupported.",
      )
    } finally {
      setProbingFile(false)
    }
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragOver(false)
    void selectFile(event.dataTransfer.files?.[0])
  }

  const checkAudioUrl = async (): Promise<number | null> => {
    const trimmed = audioUrl.trim()
    if (!/^https?:\/\//i.test(trimmed)) {
      setErrors((previous) => ({
        ...previous,
        audioUrl: "Enter a full URL starting with http:// or https://.",
      }))
      return null
    }
    setErrors((previous) => {
      const next = { ...previous }
      delete next.audioUrl
      return next
    })
    setProbingUrl(true)
    try {
      const duration = await probeAudioDuration(trimmed)
      setUrlDuration(duration)
      return duration
    } catch {
      setUrlDuration(null)
      setErrors((previous) => ({
        ...previous,
        audioUrl:
          "We couldn't read audio from that URL. Check the link is a direct audio file that allows playback.",
      }))
      return null
    } finally {
      setProbingUrl(false)
    }
  }

  const pauseUpload = () => {
    abortRef.current?.abort()
  }

  const onSubmit = async () => {
    setFormError(null)
    const nextErrors: Record<string, string> = {}

    const baseMeta = {
      showId: showId === "new" ? 1 : Number(showId),
      title: title.trim(),
      description: description.trim(),
      publishedAt: `${publishedDate}T12:00:00.000Z`,
      artworkUrl: artworkUrl ?? "",
      license: license.trim(),
      attribution: attribution.trim(),
      episodeNumber: parseDurationInput(episodeNumber),
    }

    const candidate =
      mode === "upload"
        ? {
            ...baseMeta,
            audioKind: "r2" as const,
            audioKey: "audio/placeholder",
            durationSeconds: fileDuration ?? 0,
          }
        : {
            ...baseMeta,
            audioKind: "external" as const,
            audioUrl: audioUrl.trim(),
            durationSeconds: urlDuration ?? 0,
          }

    const parsed = episodeInputSchema.safeParse(candidate)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form")
        if (!nextErrors[key]) {
          if (key === "durationSeconds") {
            nextErrors[mode === "upload" ? "file" : "audioUrl"] =
              mode === "upload"
                ? "Wait for the audio duration to load, or choose another file."
                : "Check the audio URL to read its duration first."
          } else if (key === "heading") {
            nextErrors.heading = issue.message
          } else {
            nextErrors[key] = issue.message
          }
        }
      }
    }

    if (showId === "new") {
      const showParsed = showInputSchema.safeParse({
        title: newShowTitle.trim(),
        author: newShowAuthor.trim(),
        description: "",
        website: "",
        license: "",
        attribution: "",
        artworkUrl: artworkUrl ?? "",
        categorySlug: newShowCategory,
      })
      if (!showParsed.success) {
        for (const issue of showParsed.error.issues) {
          const key = String(issue.path[0] ?? "show")
          const mapped =
            key === "title"
              ? "newShowTitle"
              : key === "author"
                ? "newShowAuthor"
                : key === "categorySlug"
                  ? "newShowCategory"
                  : "show"
          if (!nextErrors[mapped]) nextErrors[mapped] = issue.message
        }
      }
    }

    if (mode === "upload") {
      if (!file) nextErrors.file = nextErrors.file ?? "Choose an audio file to upload."
      if (mode === "upload" && file && !fileDuration && !nextErrors.file) {
        nextErrors.file = "Wait for the audio duration to load, or choose another file."
      }
    } else if (!audioUrl.trim() && !nextErrors.audioUrl) {
      nextErrors.audioUrl = "Paste a link to an audio file."
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      setFormError("Please fix the highlighted fields and try again.")
      return
    }

    setSubmitting(true)
    try {
      let durationSeconds = 0
      let uploaded: { key: string; contentType: string; sizeBytes: number } | null = null

      if (mode === "upload" && file) {
        const controller = new AbortController()
        abortRef.current = controller
        setUploading(true)
        setProgress(null)
        try {
          uploaded = await uploadAudioFile(file, {
            signal: controller.signal,
            onProgress: setProgress,
          })
          durationSeconds = fileDuration ?? 0
        } catch (uploadError) {
          if (uploadError instanceof DOMException && uploadError.name === "AbortError") {
            toast.message("Upload paused", {
              description: "Choose the same file again and Pod will resume from the last chunk.",
            })
            return
          }
          throw uploadError
        } finally {
          setUploading(false)
          abortRef.current = null
        }
      } else {
        durationSeconds = urlDuration ?? (await checkAudioUrl()) ?? 0
        if (!durationSeconds) {
          setFormError(
            "We couldn't read the audio duration from that URL. Check the link and try again.",
          )
          return
        }
      }

      let resolvedShowId: number
      if (showId === "new") {
        const createdShow = await createShowFn({
          data: {
            title: newShowTitle.trim(),
            author: newShowAuthor.trim(),
            description: "",
            website: "",
            license: "",
            attribution: "",
            artworkUrl: artworkUrl ?? "",
            categorySlug: newShowCategory,
          },
        })
        resolvedShowId = createdShow.id
      } else {
        resolvedShowId = Number(showId)
      }

      const createdEpisode =
        mode === "upload" && uploaded
          ? await createEpisodeFn({
              data: {
                ...baseMeta,
                showId: resolvedShowId,
                audioKind: "r2",
                audioKey: uploaded.key,
                durationSeconds,
                mimeType: uploaded.contentType,
                sizeBytes: uploaded.sizeBytes,
              },
            })
          : await createEpisodeFn({
              data: {
                ...baseMeta,
                showId: resolvedShowId,
                audioKind: "external",
                audioUrl: audioUrl.trim(),
                durationSeconds,
              },
            })

      toast.success("Episode published", { description: createdEpisode.slug })
      void navigate({ to: "/episodes/$slug", params: { slug: createdEpisode.slug } })
    } catch (error) {
      const raw = (error as Error).message || "Something went wrong while publishing."
      const message =
        raw === "UNAUTHORIZED"
          ? "Your session expired. Please sign in again."
          : raw === "FORBIDDEN"
            ? "Uploader access is required to publish episodes."
            : raw
      setFormError(message)
      toast.error(message)
    } finally {
      setSubmitting(false)
    }
  }

  const busy = submitting || uploading
  const percent =
    progress && progress.totalBytes > 0
      ? Math.round((progress.loadedBytes / progress.totalBytes) * 100)
      : 0

  return (
    <form
      className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
      onSubmit={(event) => {
        event.preventDefault()
        void onSubmit()
      }}
      noValidate
    >
      <div className="space-y-6">
        <section className="rounded-2xl border bg-card p-5 shadow-sm md:p-6">
          <h2 className="font-display mb-1 text-xl font-semibold">Episode details</h2>
          <p className="mb-5 text-sm text-muted-foreground">
            Title, notes and when it should appear.
          </p>
          <div className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="episode-title">Title</Label>
              <Input
                id="episode-title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. The Sound of Cities"
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "episode-title-error" : undefined}
                maxLength={200}
                required
              />
              <FieldError id="episode-title-error" message={errors.title} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="episode-description">Description</Label>
              <Textarea
                id="episode-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What is this episode about?"
                rows={6}
                maxLength={6000}
                aria-describedby={
                  errors.description ? "episode-description-error" : "episode-description-hint"
                }
              />
              {errors.description ? (
                <FieldError id="episode-description-error" message={errors.description} />
              ) : (
                <p id="episode-description-hint" className="text-xs text-muted-foreground">
                  Plain text; blank lines start a new paragraph. {description.length}/6000
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="episode-date">Publish date</Label>
                <Input
                  id="episode-date"
                  type="date"
                  value={publishedDate}
                  onChange={(event) => setPublishedDate(event.target.value)}
                  aria-invalid={Boolean(errors.publishedAt)}
                  aria-describedby={errors.publishedAt ? "episode-date-error" : undefined}
                  required
                />
                <FieldError id="episode-date-error" message={errors.publishedAt} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="episode-number">Episode number</Label>
                <Input
                  id="episode-number"
                  inputMode="numeric"
                  value={episodeNumber}
                  onChange={(event) => setEpisodeNumber(event.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="Optional"
                  aria-describedby={errors.episodeNumber ? "episode-number-error" : undefined}
                />
                <FieldError id="episode-number-error" message={errors.episodeNumber} />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="episode-show">Show</Label>
              <Select value={showId} onValueChange={setShowId}>
                <SelectTrigger id="episode-show" className="w-full" aria-label="Show">
                  <SelectValue placeholder="Choose a show" />
                </SelectTrigger>
                <SelectContent>
                  {shows.map((show) => (
                    <SelectItem key={show.id} value={String(show.id)}>
                      {show.title}
                    </SelectItem>
                  ))}
                  <SelectItem value="new">+ Create a new show</SelectItem>
                </SelectContent>
              </Select>
              <FieldError id="episode-show-error" message={errors.showId} />
            </div>

            {showId === "new" && (
              <div className="space-y-4 rounded-xl border border-dashed bg-surface/50 p-4">
                <p className="text-sm font-semibold">New show</p>
                <div className="space-y-2">
                  <Label htmlFor="new-show-title">Show title</Label>
                  <Input
                    id="new-show-title"
                    value={newShowTitle}
                    onChange={(event) => setNewShowTitle(event.target.value)}
                    placeholder="e.g. Field Notes"
                    aria-invalid={Boolean(errors.newShowTitle)}
                    aria-describedby={errors.newShowTitle ? "new-show-title-error" : undefined}
                    maxLength={140}
                  />
                  <FieldError id="new-show-title-error" message={errors.newShowTitle} />
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="new-show-author">Author</Label>
                    <Input
                      id="new-show-author"
                      value={newShowAuthor}
                      onChange={(event) => setNewShowAuthor(event.target.value)}
                      placeholder="Your name or studio"
                      aria-invalid={Boolean(errors.newShowAuthor)}
                      aria-describedby={errors.newShowAuthor ? "new-show-author-error" : undefined}
                      maxLength={140}
                    />
                    <FieldError id="new-show-author-error" message={errors.newShowAuthor} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="new-show-category">Category</Label>
                    <Select value={newShowCategory} onValueChange={setNewShowCategory}>
                      <SelectTrigger
                        id="new-show-category"
                        className="w-full"
                        aria-label="Category"
                      >
                        <SelectValue placeholder="Category" />
                      </SelectTrigger>
                      <SelectContent>
                        {categories.map((category) => (
                          <SelectItem key={category.slug} value={category.slug}>
                            {category.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FieldError id="new-show-category-error" message={errors.newShowCategory} />
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-2xl border bg-card p-5 shadow-sm md:p-6">
          <h2 className="font-display mb-1 text-xl font-semibold">
            Artwork, license &amp; credits
          </h2>
          <p className="mb-5 text-sm text-muted-foreground">
            Optional cover for this episode, plus the licensing details shown on its page.
          </p>
          <div className="space-y-5">
            <CoverPicker
              value={artworkUrl}
              onChange={setArtworkUrl}
              label="Episode cover"
              description="JPEG, PNG, WebP, GIF or AVIF, up to 5 MB. Square works best. Defaults to the show artwork."
            />
            <div className="space-y-2">
              <Label htmlFor="episode-license">License</Label>
              <Input
                id="episode-license"
                value={license}
                onChange={(event) => setLicense(event.target.value)}
                placeholder="e.g. CC BY 4.0, Public domain, All rights reserved"
                maxLength={240}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="episode-attribution">Attribution</Label>
              <Textarea
                id="episode-attribution"
                value={attribution}
                onChange={(event) => setAttribution(event.target.value)}
                placeholder="Who made this, and how should they be credited?"
                rows={2}
                maxLength={600}
              />
            </div>
          </div>
        </section>
      </div>

      <div className="space-y-6">
        <section className="rounded-2xl border bg-card p-5 shadow-sm md:p-6">
          <h2 className="font-display mb-1 text-xl font-semibold">Audio</h2>
          <p className="mb-4 text-sm text-muted-foreground">
            Upload a file to Pod's storage (chunked, resumable) or point at an external audio URL.
          </p>
          <Tabs value={mode} onValueChange={(value) => setMode(value as "upload" | "url")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="upload" className="gap-2">
                <Upload className="size-4" />
                Upload file
              </TabsTrigger>
              <TabsTrigger value="url" className="gap-2">
                <Link2 className="size-4" />
                External URL
              </TabsTrigger>
            </TabsList>

            <TabsContent value="upload" className="mt-4 space-y-3">
              {/* biome-ignore lint/a11y/noStaticElementInteractions: drop zone mirrors the Choose file button */}
              {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: drag-and-drop is a progressive enhancement */}
              <div
                onDragOver={(event) => {
                  event.preventDefault()
                  setDragOver(true)
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={onDrop}
                className={
                  dragOver
                    ? "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-brand bg-brand-soft/60 px-4 py-10 text-center transition-colors"
                    : "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-border bg-surface/40 px-4 py-10 text-center transition-colors"
                }
              >
                <span className="mb-3 grid size-12 place-items-center rounded-2xl bg-card text-brand shadow-sm">
                  <FileAudio className="size-6" aria-hidden="true" />
                </span>
                <p className="font-medium">Drag and drop your audio file here</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  MP3, M4A, AAC, OGG, WAV, FLAC or WebM — up to 1 GB
                </p>
                <input
                  ref={fileInputRef}
                  id="audio-file"
                  type="file"
                  accept="audio/*,.mp3,.m4a,.aac,.ogg,.wav,.flac,.webm"
                  className="sr-only"
                  onChange={(event) => void selectFile(event.target.files?.[0])}
                  aria-label="Choose an audio file"
                />
                <Button
                  type="button"
                  variant="outline"
                  className="mt-4 rounded-full"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload className="size-4" />
                  Choose file
                </Button>
              </div>

              {file && (
                <div className="rounded-xl border bg-surface/60 p-3">
                  <div className="flex items-center gap-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-card text-brand shadow-sm">
                      <AudioLines className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{file.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatBytes(file.size)}
                        {probingFile && " · reading duration…"}
                        {fileDuration ? ` · ${formatDuration(fileDuration)}` : ""}
                        {fileDuration ? ` · ${"chunked upload, resumable"}` : ""}
                      </p>
                    </div>
                    {!uploading && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="rounded-full"
                        onClick={() => {
                          setFile(null)
                          setFileDuration(null)
                          setFileError(null)
                          setResumable(null)
                          setProgress(null)
                        }}
                        aria-label="Remove selected file"
                      >
                        <X className="size-4" />
                      </Button>
                    )}
                  </div>
                  {resumable && !uploading && (
                    <p className="mt-2 text-xs font-medium text-brand">
                      An unfinished upload for this file was found — it will resume from the last
                      chunk.
                    </p>
                  )}
                </div>
              )}
              {fileError && (
                <p
                  role="alert"
                  className="flex items-start gap-1.5 text-xs font-medium text-destructive"
                >
                  <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  {fileError}
                </p>
              )}
              <FieldError id="audio-file-error" message={errors.file} />
            </TabsContent>

            <TabsContent value="url" className="mt-4 space-y-3">
              <div className="space-y-2">
                <Label htmlFor="audio-url">Audio URL</Label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="audio-url"
                    type="url"
                    inputMode="url"
                    placeholder="https://example.com/episode.mp3"
                    value={audioUrl}
                    onChange={(event) => {
                      setAudioUrl(event.target.value)
                      setUrlDuration(null)
                    }}
                    onBlur={() => {
                      if (audioUrl.trim().length > 0 && !urlDuration) void checkAudioUrl()
                    }}
                    aria-invalid={Boolean(errors.audioUrl)}
                    aria-describedby={errors.audioUrl ? "audio-url-error" : "audio-url-hint"}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => void checkAudioUrl()}
                    disabled={probingUrl || audioUrl.trim().length === 0}
                  >
                    {probingUrl ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Link2 className="size-4" />
                    )}
                    Check link
                  </Button>
                </div>
                {errors.audioUrl ? (
                  <FieldError id="audio-url-error" message={errors.audioUrl} />
                ) : (
                  <p id="audio-url-hint" className="text-xs text-muted-foreground">
                    {urlDuration
                      ? `Duration detected: ${formatDuration(urlDuration)}`
                      : "A direct link to an MP3, M4A or other audio file. Duration is read in your browser."}
                  </p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </section>

        {uploading && (
          <section className="rounded-2xl border bg-card p-5 shadow-sm" aria-live="polite">
            <div className="mb-2 flex items-center justify-between text-sm">
              <span className="font-medium">
                {progress?.resumed ? "Resuming upload…" : "Uploading…"} {percent}%
              </span>
              <span className="tabular-nums text-muted-foreground">
                {progress
                  ? `${formatBytes(progress.loadedBytes)} / ${formatBytes(progress.totalBytes)}`
                  : "Starting…"}
              </span>
            </div>
            <Progress value={percent} className="h-2" />
            <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>
                {progress && progress.chunkCount > 0
                  ? `Chunk ${progress.partNumber || 1} of ${progress.chunkCount} · 8 MB parts`
                  : "Preparing multipart upload"}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={pauseUpload}
              >
                <Pause className="size-3.5" />
                Pause
              </Button>
            </div>
          </section>
        )}

        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}

        <div className="sticky bottom-24 z-10 flex flex-col gap-3 rounded-2xl border bg-card/95 p-4 shadow-lg backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-muted-foreground">
            {mode === "upload"
              ? "Audio is uploaded in 8 MB chunks with R2 multipart upload, then published."
              : "No upload needed — Pod streams directly from the external URL."}
          </p>
          <Button
            type="submit"
            size="lg"
            disabled={busy || probingFile || probingUrl}
            className="h-11 shrink-0 rounded-full bg-brand px-6 text-brand-foreground hover:bg-brand/90"
          >
            {busy ? <Loader2 className="size-4 animate-spin" /> : <Upload className="size-4" />}
            {uploading ? "Uploading…" : submitting ? "Publishing…" : "Publish episode"}
          </Button>
        </div>
      </div>
    </form>
  )
}
