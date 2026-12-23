import { createFileRoute, Link, redirect } from "@tanstack/react-router"
import { ArrowLeft, ShieldAlert } from "lucide-react"
import { PageError, PageSkeleton } from "@/components/page-states"
import { StudioManager } from "@/components/studio-manager"
import { Button } from "@/components/ui/button"
import { getUploaderDataFn, getUploaderFormsFn, getViewerFn } from "@/server/functions"

export const Route = createFileRoute("/studio")({
  loader: async () => {
    const viewer = await getViewerFn()
    if (!viewer) {
      throw redirect({ to: "/login", search: { redirect: "/studio" } })
    }
    if (!viewer.isUploader) {
      return { viewer, data: null, categories: [] }
    }
    const [uploader, forms] = await Promise.all([getUploaderDataFn(), getUploaderFormsFn()])
    return {
      viewer,
      data: uploader.data,
      categories: forms.categories,
    }
  },
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: () => ({
    meta: [
      { title: "Studio · Pod" },
      { name: "robots", content: "noindex" },
      { name: "description", content: "Manage the shows and episodes you published on Pod." },
    ],
  }),
  component: StudioPage,
})

function StudioPage() {
  const { viewer, data, categories } = Route.useLoaderData()
  if (!data) {
    return (
      <main className="mx-auto flex w-full max-w-lg flex-col items-center px-4 py-20 text-center">
        <span className="mb-5 grid size-14 place-items-center rounded-2xl bg-brand-soft text-brand">
          <ShieldAlert className="size-7" aria-hidden="true" />
        </span>
        <h1 className="font-display text-3xl font-semibold">Uploader access required</h1>
        <p className="mt-3 text-muted-foreground">
          You're signed in as <span className="font-medium text-foreground">{viewer.email}</span>,
          which isn't on the uploader allow-list for this Pod instance.
        </p>
        <Button asChild variant="outline" className="mt-6 rounded-full">
          <Link to="/">
            <ArrowLeft className="size-4" />
            Back to Discover
          </Link>
        </Button>
      </main>
    )
  }
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8 md:py-10">
      <div className="mb-10 max-w-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Studio</p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
          Manage your shows
        </h1>
        <p className="mt-2 text-muted-foreground">
          Edit or delete the episodes and shows you published. Changes go live immediately.
        </p>
      </div>
      <StudioManager episodes={data.episodes} shows={data.shows} categories={categories} />
    </main>
  )
}
