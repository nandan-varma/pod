import { ImagePlus, Loader2, Trash2 } from "lucide-react"
import { useRef, useState } from "react"
import { toast } from "sonner"
import { EpisodeArt } from "@/components/episode-art"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"]
const MAX_BYTES = 5 * 1024 * 1024

interface CoverPickerProps {
  value: string | null
  onChange: (url: string | null) => void
  label?: string
  description?: string
}

/** Uploads a cover image to R2 (size/type checked server-side too) and returns its /api/covers URL. */
export function CoverPicker({
  value,
  onChange,
  label = "Cover image",
  description,
}: CoverPickerProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!ALLOWED_TYPES.includes(file.type)) {
      setError("Use a JPEG, PNG, WebP, GIF or AVIF image.")
      return
    }
    if (file.size > MAX_BYTES) {
      setError("Cover images must be 5 MB or smaller.")
      return
    }
    setUploading(true)
    try {
      const response = await fetch("/api/cover", {
        method: "POST",
        headers: { "content-type": file.type },
        body: file,
        credentials: "same-origin",
      })
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: string } | null
        throw new Error(body?.error ?? "Could not upload the cover image.")
      }
      const payload = (await response.json()) as { url: string }
      onChange(payload.url)
      toast.success("Cover uploaded")
    } catch (uploadError) {
      const message = (uploadError as Error).message || "Could not upload the cover image."
      setError(message)
      toast.error(message)
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ""
    }
  }

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium leading-none">{label}</p>
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      <div className="flex items-center gap-3">
        <div className="relative">
          <EpisodeArt
            src={value}
            alt={value ? "Cover preview" : "No cover selected"}
            className="size-20 rounded-xl shadow-sm"
          />
          {uploading && (
            <span className="absolute inset-0 grid place-items-center rounded-xl bg-background/70">
              <Loader2 className="size-5 animate-spin text-brand" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            type="file"
            accept={ALLOWED_TYPES.join(",")}
            className="sr-only"
            onChange={(event) => void handleFile(event.target.files?.[0])}
            aria-label={`Upload ${label.toLowerCase()}`}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            className={cn("rounded-full")}
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ImagePlus className="size-4" />
            )}
            {value ? "Replace" : "Upload image"}
          </Button>
          {value && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="rounded-full text-muted-foreground hover:text-destructive"
              disabled={uploading}
              onClick={() => onChange(null)}
            >
              <Trash2 className="size-4" />
              Remove
            </Button>
          )}
        </div>
      </div>
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
