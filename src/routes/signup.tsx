import { createFileRoute, Link, useNavigate, useRouter } from "@tanstack/react-router"
import { AlertCircle, Loader2 } from "lucide-react"
import { type FormEvent, useEffect, useState } from "react"
import { toast } from "sonner"
import { AuthShell } from "@/components/auth-shell"
import { useViewer } from "@/components/session-context"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { authClient, authErrorMessage } from "@/lib/auth-client"
import { signUpSchema } from "@/lib/validation"

export const Route = createFileRoute("/signup")({
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect:
      typeof search.redirect === "string" &&
      search.redirect.startsWith("/") &&
      !search.redirect.startsWith("//")
        ? search.redirect
        : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Create an account · Pod" },
      { name: "robots", content: "noindex" },
      {
        name: "description",
        content:
          "Create a Pod account to sync listening progress, favorites and your Up Next queue.",
      },
    ],
  }),
  component: SignupPage,
})

function SignupPage() {
  const navigate = useNavigate()
  const router = useRouter()
  const { redirect } = Route.useSearch()
  const viewer = useViewer()
  const [name, setName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, setPending] = useState(false)

  const target = redirect ?? "/library"

  useEffect(() => {
    if (viewer) void navigate({ to: target, replace: true })
  }, [viewer, navigate, target])

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError(null)
    const parsed = signUpSchema.safeParse({ name, email, password })
    if (!parsed.success) {
      const next: Record<string, string> = {}
      for (const issue of parsed.error.issues) {
        const field = String(issue.path[0] ?? "form")
        if (!next[field]) next[field] = issue.message
      }
      setErrors(next)
      return
    }
    setErrors({})
    setPending(true)
    try {
      const { error } = await authClient.signUp.email({
        name: parsed.data.name,
        email: parsed.data.email,
        password: parsed.data.password,
      })
      if (error) {
        setFormError(authErrorMessage(error, "Could not create your account. Please try again."))
        return
      }
      await router.invalidate()
      toast.success("Welcome to Pod", { description: "Your library is ready — start listening." })
      void navigate({ to: target, replace: true })
    } catch {
      setFormError("Could not reach the server. Check your connection and try again.")
    } finally {
      setPending(false)
    }
  }

  return (
    <AuthShell>
      <div className="mb-8">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-brand">Join Pod</p>
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight md:text-4xl">
          Create your account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          One account keeps your progress, favorites and queue in sync.
        </p>
      </div>

      {formError && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-sm text-destructive"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>{formError}</span>
        </div>
      )}

      <form onSubmit={onSubmit} noValidate className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            name="name"
            autoComplete="name"
            placeholder="Your name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "name-error" : undefined}
            className="h-11 rounded-xl"
            required
          />
          {errors.name && (
            <p id="name-error" className="text-xs font-medium text-destructive">
              {errors.name}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            inputMode="email"
            placeholder="you@example.com"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "email-error" : undefined}
            className="h-11 rounded-xl"
            required
          />
          {errors.email && (
            <p id="email-error" className="text-xs font-medium text-destructive">
              {errors.email}
            </p>
          )}
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "password-error" : "password-hint"}
            className="h-11 rounded-xl"
            required
          />
          {errors.password ? (
            <p id="password-error" className="text-xs font-medium text-destructive">
              {errors.password}
            </p>
          ) : (
            <p id="password-hint" className="text-xs text-muted-foreground">
              Use at least 8 characters.
            </p>
          )}
        </div>
        <Button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-full bg-brand text-base text-brand-foreground hover:bg-brand/90"
        >
          {pending && <Loader2 className="size-4 animate-spin" />}
          {pending ? "Creating account…" : "Create account"}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link
          to="/login"
          search={redirect ? { redirect } : {}}
          className="font-semibold text-foreground underline underline-offset-4 hover:text-brand"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  )
}
