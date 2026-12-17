import { createFileRoute } from "@tanstack/react-router"
import { NotFoundContent } from "@/components/page-states"

export const Route = createFileRoute("/$")({
  head: () => ({ meta: [{ title: "Page not found · Pod" }] }),
  component: NotFoundContent,
})
