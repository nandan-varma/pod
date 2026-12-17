import { type FormEvent, useState } from "react"
import { Link, useNavigate, useSearchParams } from "react-router"
import { Button } from "@/components/ui/button"
import { supabase } from "@/lib/supabase"
import { usePageMeta } from "@/lib/use-page-meta"

type AuthIntent = "signin" | "signup"

export function LoginPage() {
  usePageMeta("Login · Podcasts App")
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const message = searchParams.get("message")
  const [pending, setPending] = useState<AuthIntent | null>(null)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null
    const intent: AuthIntent = submitter?.value === "signup" ? "signup" : "signin"
    const formData = new FormData(event.currentTarget)
    const email = formData.get("email") as string
    const password = formData.get("password") as string

    setPending(intent)

    if (intent === "signin") {
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      setPending(null)
      if (error) {
        navigate("/login?message=Could not authenticate user")
        return
      }
      navigate("/protected")
      return
    }

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    })
    setPending(null)
    if (error) {
      navigate("/login?message=Could not authenticate user")
      return
    }
    navigate("/login?message=Check email to continue sign in process")
  }

  return (
    <div className="flex-1 flex flex-col w-full px-8 sm:max-w-md justify-center gap-2">
      <Link
        to="/"
        className="absolute left-8 top-8 py-2 px-4 rounded-md no-underline flex items-center group text-sm"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="24"
          height="24"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="mr-2 h-4 w-4 transition-transform group-hover:-translate-x-1"
        >
          <polyline points="15 18 9 12 15 6" />
        </svg>{" "}
        Back
      </Link>

      <form
        className="animate-in flex-1 flex flex-col w-full justify-center gap-2 text-foreground"
        onSubmit={handleSubmit}
      >
        <label className="text-md" htmlFor="email">
          Email
        </label>
        <input
          className="rounded-md px-4 py-2 bg-inherit border mb-6"
          name="email"
          placeholder="you@example.com"
          required
        />
        <label className="text-md" htmlFor="password">
          Password
        </label>
        <input
          className="rounded-md px-4 py-2 bg-inherit border mb-6"
          type="password"
          name="password"
          placeholder="••••••••"
          required
        />
        <Button type="submit" name="intent" value="signin" aria-disabled={pending !== null}>
          {pending === "signin" ? "Signing In..." : "Sign In"}
        </Button>
        <Button type="submit" name="intent" value="signup" aria-disabled={pending !== null}>
          {pending === "signup" ? "Signing Up..." : "Sign Up"}
        </Button>
        {message && <p className="mt-4 p-4 bg-foreground/10 text-foreground text-center">{message}</p>}
      </form>
    </div>
  )
}
