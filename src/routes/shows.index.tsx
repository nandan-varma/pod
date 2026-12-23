import { createFileRoute, Link } from "@tanstack/react-router"
import { Library, Search } from "lucide-react"
import { EmptyState } from "@/components/empty-state"
import { PageError, PageSkeleton } from "@/components/page-states"
import { SectionHeading } from "@/components/section-heading"
import { ShowCard } from "@/components/show-card"
import { Button } from "@/components/ui/button"
import { getShowsIndexFn } from "@/server/functions"

interface ShowsSearch {
  category?: string
}

export const Route = createFileRoute("/shows/")({
  validateSearch: (search: Record<string, unknown>): ShowsSearch => ({
    category:
      typeof search.category === "string" && search.category.length > 0
        ? search.category
        : undefined,
  }),
  loader: () => getShowsIndexFn(),
  pendingComponent: PageSkeleton,
  errorComponent: PageError,
  head: ({ loaderData }) => {
    const origin = loaderData?.origin
    const url = origin ? `${origin}/shows` : null
    const title = "Browse all shows · Pod"
    const description =
      "Browse every podcast show in Pod, from science and technology to history, design, news, storytelling and music."
    const jsonLd = {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: "Pod",
      description,
      url: url ?? "https://pod.nandanvarma.com/shows",
      author: {
        "@type": "Person",
        name: "Nandan Varma",
        url: "https://www.nandan.fyi",
      },
    }
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(url ? [{ property: "og:url", content: url }] : []),
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
      ],
      links: url ? [{ rel: "canonical", href: url }] : [],
      scripts: [{ type: "application/ld+json", children: JSON.stringify(jsonLd) }],
    }
  },
  component: ShowsIndexPage,
})

function ShowsIndexPage() {
  const { shows, categories } = Route.useLoaderData()
  const { category } = Route.useSearch()
  const activeCategory = categories.find((item) => item.slug === category)
  const filtered = category
    ? shows.filter((show) => show.categories.some((item) => item.slug === category))
    : shows

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10">
      <SectionHeading
        eyebrow="The whole shelf"
        title={activeCategory ? `${activeCategory.name} shows` : "All shows"}
        description={
          activeCategory
            ? `${filtered.length} ${filtered.length === 1 ? "show" : "shows"} in ${activeCategory.name}.`
            : "Every podcast in the library, from publisher RSS feeds to recordings hosted on Pod."
        }
      />

      <nav className="mb-8 flex flex-wrap gap-2" aria-label="Filter shows by category">
        <Link
          to="/shows"
          search={{}}
          className={
            !category
              ? "rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
              : "rounded-full border bg-card px-4 py-2 text-sm font-medium transition-colors hover:border-brand/50 hover:bg-accent"
          }
        >
          All
        </Link>
        {categories.map((item) => (
          <Link
            key={item.slug}
            to="/shows"
            search={{ category: item.slug }}
            className={
              category === item.slug
                ? "rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                : "rounded-full border bg-card px-4 py-2 text-sm font-medium transition-colors hover:border-brand/50 hover:bg-accent"
            }
          >
            {item.name}
            <span className="ml-1.5 text-xs text-muted-foreground">{item.showCount}</span>
          </Link>
        ))}
      </nav>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Library}
          title="No shows in this category yet"
          description="Try another category or browse the full library."
          action={
            <Button asChild className="rounded-full">
              <Link to="/shows" search={{}}>
                <Search className="size-4" />
                Browse all shows
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 lg:grid-cols-5">
          {filtered.map((show, index) => (
            <ShowCard key={show.id} show={show} priority={index < 5} />
          ))}
        </div>
      )}
    </main>
  )
}
