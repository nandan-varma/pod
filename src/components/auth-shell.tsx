import { Link } from "@tanstack/react-router"
import { AudioLines, Headphones, ListMusic, RefreshCw } from "lucide-react"
import type { ReactNode } from "react"

const PERKS = [
  {
    icon: RefreshCw,
    title: "Progress that follows you",
    text: "Pick up on any device, right where you paused.",
  },
  {
    icon: ListMusic,
    title: "Your queue, remembered",
    text: "Line up episodes and keep them across sessions.",
  },
  {
    icon: Headphones,
    title: "Favorites in one place",
    text: "Save the episodes and shows you want to come back to.",
  },
]

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <main className="mx-auto grid w-full max-w-6xl flex-1 items-stretch gap-8 px-4 py-8 lg:grid-cols-[1fr_1fr] lg:py-12">
      <section className="relative hidden overflow-hidden rounded-3xl bg-primary p-10 text-primary-foreground lg:flex lg:flex-col lg:justify-between">
        <div
          className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-brand/40 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-28 -left-16 size-72 rounded-full bg-primary-foreground/10 blur-3xl"
          aria-hidden="true"
        />
        <div className="relative">
          <Link to="/" className="inline-flex items-center gap-2.5">
            <span className="grid size-10 place-items-center rounded-xl bg-brand text-brand-foreground">
              <AudioLines className="size-5" aria-hidden="true" />
            </span>
            <span className="font-display text-3xl font-bold tracking-tight">Pod</span>
          </Link>
          <p className="font-display mt-12 text-4xl font-semibold leading-tight text-balance">
            Your podcasts, your place, your progress.
          </p>
          <p className="mt-3 max-w-sm text-primary-foreground/80">
            A calmer way to listen: no feed algorithms, just the shows you follow and the episodes
            you queue.
          </p>
        </div>
        <ul className="relative mt-10 space-y-5">
          {PERKS.map((perk) => (
            <li key={perk.title} className="flex items-start gap-3">
              <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-primary-foreground/10">
                <perk.icon className="size-4" aria-hidden="true" />
              </span>
              <span>
                <span className="block text-sm font-semibold">{perk.title}</span>
                <span className="block text-sm text-primary-foreground/75">{perk.text}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex items-center justify-center">
        <div className="w-full max-w-md">{children}</div>
      </section>
    </main>
  )
}
