import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router"
import { ArrowLeft, ShieldAlert, Sparkles } from "lucide-react"
import { PageError, PageSkeleton } from "@/components/page-states"
import { PublishForm } from "@/components/publish-form"
import { Button } from "@/components/ui/button"
import { getUploaderFormsFn, getViewerFn } from "@/server/functions"

export const Route = createFileRoute("/upload")({
  loader: async () => {
    const viewer = await getViewerFn()
    if (!viewer) {
      throw redirect({ to: "/login", search: { redirect: "/upload" } })
    }
    if (!viewer.isUploader) {
      return { viewer, forms: null }
    }
    const forms = await getUploaderFormsFn()
    return { viewer, forms }
  },
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: () => ({
    meta: [
      { title: "Publish an episode · Pod" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content: "Upload audio to Pod or publish an episode from an external URL.",
      },
    ],
  }),
  component: UploadPage,
})

function UploadPage() {
  const { forms, viewer } = Route.useLoaderData()
  const router = useRouter()

  if (!forms) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-20 text-center">
        <span className="mb-5 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
          <ShieldAlert className="size-7" aria-hidden="true" />
        </span>
        <h1 className="font-display text-3xl font-semibold">Uploader access required</h1>
        <p className="mt-3 text-muted-foreground">
          You're signed in as <span className="font-medium text-foreground">{viewer.email}</span>,
          which isn't on the uploader allow-list for this Pod instance. Ask the owner to add your
          email to the{" "}
          <code className="rounded bg-surface px-1.5 py-0.5 text-xs">UPLOADER_EMAILS</code> secret.
        </p>
        <div className="mt-6 flex gap-3">
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/">
              <ArrowLeft className="size-4" />
              Back to Discover
            </Link>
          </Button>
          <Button
            variant="outline"
            className="rounded-full"
            onClick={() => void router.invalidate()}
          >
            Check again
          </Button>
        </div>
      </main>
    )
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-8 md:py-10">
      <div className="mb-8 max-w-2xl">
        <p className="inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-brand shadow-sm">
          <Sparkles className="size-3.5" aria-hidden="true" />
          Studio
        </p>
        <h1 className="font-display mt-3 text-3xl font-semibold tracking-tight md:text-4xl">
          Publish an episode
        </h1>
        <p className="mt-2 text-muted-foreground">
          Add an episode to any show in the library, or create a new show on the spot. Your upload
          runs straight to Cloudflare R2 in resumable chunks.
        </p>
      </div>
      <PublishForm shows={forms.shows} categories={forms.categories} />
    </main>
  )
}
