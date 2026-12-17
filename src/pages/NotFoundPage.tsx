import { Link } from "react-router"
import { usePageMeta } from "@/lib/use-page-meta"

export function NotFoundPage() {
  usePageMeta("404 – Not Found · Podcasts App")
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-2xl font-bold">404 - Not Found</h1>
      <p className="text-muted-foreground">This page could not be found.</p>
      <Link to="/" className="text-sm font-medium underline underline-offset-4">
        Back to home
      </Link>
    </div>
  )
}
