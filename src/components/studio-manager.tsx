import { Link, useRouter } from "@tanstack/react-router"
import {
  AlertTriangle,
  CalendarDays,
  Clock3,
  ExternalLink,
  Loader2,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { type FormEvent, useState } from "react"
import { toast } from "sonner"
import { CoverPicker } from "@/components/cover-picker"
import { EmptyState } from "@/components/empty-state"
import { EpisodeArt } from "@/components/episode-art"
import { SectionHeading } from "@/components/section-heading"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Textarea } from "@/components/ui/textarea"
import { formatDateShort, formatDuration } from "@/lib/format"
import type { EpisodeSummary, ShowSummary } from "@/lib/types"
import { episodeUpdateSchema, showUpdateSchema } from "@/lib/validation"
import { deleteEpisodeFn, deleteShowFn, updateEpisodeFn, updateShowFn } from "@/server/functions"

interface StudioManagerProps {
  episodes: EpisodeSummary[]
  shows: ShowSummary[]
  categories: Array<{ slug: string; name: string }>
}

type DeleteTarget = { kind: "episode" | "show"; id: number; title: string }

function collectErrors(issues: Array<{ path: PropertyKey[]; message: string }>) {
  const errors: Record<string, string> = {}
  for (const issue of issues) {
    const key = String(issue.path[0] ?? "form")
    if (!errors[key]) errors[key] = issue.message
  }
  return errors
}

export function StudioManager({ episodes, shows, categories }: StudioManagerProps) {
  const router = useRouter()
  const [editingEpisode, setEditingEpisode] = useState<EpisodeSummary | null>(null)
  const [editingShow, setEditingShow] = useState<ShowSummary | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null)
  const [deleting, setDeleting] = useState(false)

  const confirmDelete = async () => {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      if (deleteTarget.kind === "episode") {
        await deleteEpisodeFn({ data: { id: deleteTarget.id } })
        toast.success("Episode deleted", { description: deleteTarget.title })
      } else {
        await deleteShowFn({ data: { id: deleteTarget.id } })
        toast.success("Show deleted", { description: deleteTarget.title })
      }
      setDeleteTarget(null)
      await router.invalidate()
    } catch (error) {
      toast.error((error as Error).message || "Could not delete. Please try again.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <div className="space-y-14">
      <section aria-labelledby="studio-episodes">
        <SectionHeading
          eyebrow="Your uploads"
          title="Episodes"
          description="Edit the details or remove episodes you published. Episodes from publisher feeds can't be edited."
          action={
            <Button asChild className="rounded-full">
              <Link to="/upload">
                <Plus className="size-4" />
                New episode
              </Link>
            </Button>
          }
        />
        {episodes.length === 0 ? (
          <EmptyState
            icon={Pencil}
            title="You haven't published any episodes yet"
            description="Upload an audio file or add an episode from an external URL to see it here."
            action={
              <Button asChild className="rounded-full">
                <Link to="/upload">
                  <Plus className="size-4" />
                  Publish your first episode
                </Link>
              </Button>
            }
          />
        ) : (
          <ul className="space-y-2">
            {episodes.map((episode) => (
              <li
                key={episode.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm sm:flex-nowrap"
              >
                <EpisodeArt src={episode.artworkUrl} alt="" className="size-14 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/episodes/$slug"
                    params={{ slug: episode.slug }}
                    className="line-clamp-1 font-semibold hover:underline"
                  >
                    {episode.title}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">{episode.showTitle}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1">
                      <CalendarDays className="size-3.5" aria-hidden="true" />
                      {formatDateShort(episode.publishedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock3 className="size-3.5" aria-hidden="true" />
                      {formatDuration(episode.durationSeconds)}
                    </span>
                    <span className="rounded-full bg-surface px-2 py-0.5 font-medium">
                      {episode.audioKind === "r2" ? "Hosted on Pod" : "External URL"}
                    </span>
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    asChild
                    variant="ghost"
                    size="icon"
                    className="rounded-full"
                    aria-label={`View ${episode.title}`}
                  >
                    <Link to="/episodes/$slug" params={{ slug: episode.slug }}>
                      <ExternalLink className="size-4" />
                    </Link>
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full"
                    onClick={() => setEditingEpisode(episode)}
                    aria-label={`Edit ${episode.title}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      setDeleteTarget({ kind: "episode", id: episode.id, title: episode.title })
                    }
                    aria-label={`Delete ${episode.title}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="studio-shows">
        <SectionHeading
          eyebrow="Your shows"
          title="Shows"
          description="Shows you created in Pod. Deleting a show removes its episodes too."
        />
        {shows.length === 0 ? (
          <EmptyState
            icon={Plus}
            title="No custom shows yet"
            description="Create a show while publishing an episode and it will show up here for editing."
            action={
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/upload">Go to publish</Link>
              </Button>
            }
          />
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {shows.map((show) => (
              <li
                key={show.id}
                className="flex items-center gap-3 rounded-2xl border bg-card p-3 shadow-sm"
              >
                <EpisodeArt src={show.artworkUrl} alt="" className="size-16 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <Link
                    to="/shows/$slug"
                    params={{ slug: show.slug }}
                    className="line-clamp-1 font-semibold hover:underline"
                  >
                    {show.title}
                  </Link>
                  <p className="truncate text-sm text-muted-foreground">{show.author}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {show.episodeCount} {show.episodeCount === 1 ? "episode" : "episodes"} ·{" "}
                    {show.categories.map((category) => category.name).join(", ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full"
                    onClick={() => setEditingShow(show)}
                    aria-label={`Edit ${show.title}`}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="rounded-full text-muted-foreground hover:text-destructive"
                    onClick={() =>
                      setDeleteTarget({ kind: "show", id: show.id, title: show.title })
                    }
                    aria-label={`Delete ${show.title}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {editingEpisode && (
        <EditEpisodeDialog
          episode={editingEpisode}
          onClose={() => setEditingEpisode(null)}
          onSaved={async () => {
            setEditingEpisode(null)
            await router.invalidate()
          }}
        />
      )}
      {editingShow && (
        <EditShowDialog
          show={editingShow}
          categories={categories}
          onClose={() => setEditingShow(null)}
          onSaved={async () => {
            setEditingShow(null)
            await router.invalidate()
          }}
        />
      )}

      <AlertDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <AlertTriangle className="size-5 text-destructive" aria-hidden="true" />
              Delete {deleteTarget?.kind === "show" ? "show" : "episode"}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget?.kind === "show"
                ? `"${deleteTarget.title}" and all of its episodes will be permanently deleted, including uploaded audio and covers in Pod's storage. This can't be undone.`
                : `"${deleteTarget?.title}" will be permanently deleted, along with its uploaded audio or cover and everyone's listening progress for it. This can't be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={deleting}
              onClick={(event) => {
                event.preventDefault()
                void confirmDelete()
              }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting && <Loader2 className="size-4 animate-spin" />}
              Delete permanently
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}

function EditEpisodeDialog({
  episode,
  onClose,
  onSaved,
}: {
  episode: EpisodeSummary
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const [title, setTitle] = useState(episode.title)
  const [description, setDescription] = useState(episode.description)
  const [publishedDate, setPublishedDate] = useState(episode.publishedAt.slice(0, 10))
  const [episodeNumber, setEpisodeNumber] = useState(
    typeof episode.episodeNumber === "number" ? String(episode.episodeNumber) : "",
  )
  const [license, setLicense] = useState(episode.license ?? "")
  const [attribution, setAttribution] = useState(episode.attribution ?? "")
  const [artworkUrl, setArtworkUrl] = useState<string | null>(episode.ownArtworkUrl)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    const parsed = episodeUpdateSchema.safeParse({
      id: episode.id,
      title: title.trim(),
      description: description.trim(),
      publishedAt: `${publishedDate}T12:00:00.000Z`,
      artworkUrl: artworkUrl ?? "",
      license: license.trim(),
      attribution: attribution.trim(),
      episodeNumber: episodeNumber ? Number(episodeNumber) : undefined,
    })
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error.issues))
      return
    }
    setErrors({})
    setPending(true)
    try {
      await updateEpisodeFn({ data: parsed.data })
      toast.success("Episode updated", { description: parsed.data.title })
      await onSaved()
    } catch (error) {
      setFormError((error as Error).message || "Could not save changes.")
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Edit episode</DialogTitle>
          <DialogDescription>
            The episode URL stays the same so shared links keep working.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="edit-episode-title">Title</Label>
            <Input
              id="edit-episode-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-invalid={Boolean(errors.title)}
              maxLength={200}
            />
            {errors.title && <p className="text-xs font-medium text-destructive">{errors.title}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-episode-description">Description</Label>
            <Textarea
              id="edit-episode-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={5}
              maxLength={6000}
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-episode-date">Publish date</Label>
              <Input
                id="edit-episode-date"
                type="date"
                value={publishedDate}
                onChange={(event) => setPublishedDate(event.target.value)}
                aria-invalid={Boolean(errors.publishedAt)}
              />
              {errors.publishedAt && (
                <p className="text-xs font-medium text-destructive">{errors.publishedAt}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-episode-number">Episode number</Label>
              <Input
                id="edit-episode-number"
                inputMode="numeric"
                value={episodeNumber}
                onChange={(event) => setEpisodeNumber(event.target.value.replace(/[^0-9]/g, ""))}
                placeholder="Optional"
              />
            </div>
          </div>
          <CoverPicker value={artworkUrl} onChange={setArtworkUrl} label="Episode cover" />

          <div className="space-y-2">
            <Label htmlFor="edit-episode-license">License</Label>
            <Input
              id="edit-episode-license"
              value={license}
              onChange={(event) => setLicense(event.target.value)}
              maxLength={240}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-episode-attribution">Attribution</Label>
            <Textarea
              id="edit-episode-attribution"
              value={attribution}
              onChange={(event) => setAttribution(event.target.value)}
              rows={2}
              maxLength={600}
            />
          </div>
          {formError && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className="bg-brand text-brand-foreground hover:bg-brand/90"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function EditShowDialog({
  show,
  categories,
  onClose,
  onSaved,
}: {
  show: ShowSummary
  categories: Array<{ slug: string; name: string }>
  onClose: () => void
  onSaved: () => void | Promise<void>
}) {
  const [title, setTitle] = useState(show.title)
  const [author, setAuthor] = useState(show.author)
  const [categorySlug, setCategorySlug] = useState(
    show.categories[0]?.slug ?? categories[0]?.slug ?? "",
  )
  const [description, setDescription] = useState(show.description)
  const [website, setWebsite] = useState(show.website ?? "")
  const [license, setLicense] = useState(show.license ?? "")
  const [attribution, setAttribution] = useState(show.attribution ?? "")
  const [artworkUrl, setArtworkUrl] = useState<string | null>(show.artworkUrl)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    const parsed = showUpdateSchema.safeParse({
      id: show.id,
      title: title.trim(),
      author: author.trim(),
      description: description.trim(),
      website: website.trim(),
      license: license.trim(),
      attribution: attribution.trim(),
      artworkUrl: artworkUrl ?? "",
      categorySlug,
    })
    if (!parsed.success) {
      setErrors(collectErrors(parsed.error.issues))
      return
    }
    setErrors({})
    setPending(true)
    try {
      await updateShowFn({ data: parsed.data })
      toast.success("Show updated", { description: parsed.data.title })
      await onSaved()
    } catch (error) {
      setFormError((error as Error).message || "Could not save changes.")
    } finally {
      setPending(false)
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl">Edit show</DialogTitle>
          <DialogDescription>Update how this show appears across Pod.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="edit-show-title">Title</Label>
            <Input
              id="edit-show-title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              aria-invalid={Boolean(errors.title)}
              maxLength={140}
            />
            {errors.title && <p className="text-xs font-medium text-destructive">{errors.title}</p>}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-show-author">Author</Label>
              <Input
                id="edit-show-author"
                value={author}
                onChange={(event) => setAuthor(event.target.value)}
                aria-invalid={Boolean(errors.author)}
                maxLength={140}
              />
              {errors.author && (
                <p className="text-xs font-medium text-destructive">{errors.author}</p>
              )}
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-show-category">Category</Label>
              <Select value={categorySlug} onValueChange={setCategorySlug}>
                <SelectTrigger id="edit-show-category" className="w-full" aria-label="Category">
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
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-show-description">Description</Label>
            <Textarea
              id="edit-show-description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              maxLength={4000}
            />
          </div>
          <CoverPicker value={artworkUrl} onChange={setArtworkUrl} label="Show cover" />
          <div className="space-y-2">
            <Label htmlFor="edit-show-website">Website</Label>
            <Input
              id="edit-show-website"
              type="url"
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              placeholder="https://"
              aria-invalid={Boolean(errors.website)}
            />
            {errors.website && (
              <p className="text-xs font-medium text-destructive">{errors.website}</p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="edit-show-license">License</Label>
              <Input
                id="edit-show-license"
                value={license}
                onChange={(event) => setLicense(event.target.value)}
                maxLength={240}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="edit-show-attribution">Attribution</Label>
              <Textarea
                id="edit-show-attribution"
                value={attribution}
                onChange={(event) => setAttribution(event.target.value)}
                rows={2}
                maxLength={600}
              />
            </div>
          </div>
          {formError && (
            <p role="alert" className="rounded-lg bg-destructive/10 p-2.5 text-sm text-destructive">
              {formError}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={pending}
              className="bg-brand text-brand-foreground hover:bg-brand/90"
            >
              {pending && <Loader2 className="size-4 animate-spin" />}
              Save changes
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
