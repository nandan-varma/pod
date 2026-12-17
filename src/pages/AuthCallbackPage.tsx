import { useEffect } from "react"
import { useNavigate } from "react-router"
import { supabase } from "@/lib/supabase"
import { usePageMeta } from "@/lib/use-page-meta"

/**
 * Landing route for email confirmation / magic links. supabase-js is configured with
 * `detectSessionInUrl`, so it exchanges the `?code=` in the URL for a session during
 * initialisation (PKCE); this page waits for that to settle, then continues to /protected.
 */
export function AuthCallbackPage() {
  usePageMeta("Signing in · Podcasts App")
  const navigate = useNavigate()

  useEffect(() => {
    let active = true

    supabase.auth.getSession().then(({ data: { session }, error }) => {
      if (!active) return
      if (!session && error) {
        navigate("/login?message=Could not authenticate user", { replace: true })
        return
      }
      navigate("/protected", { replace: true })
    })

    return () => {
      active = false
    }
  }, [navigate])

  return (
    <div className="flex-1 flex flex-col w-full items-center justify-center gap-2 px-8">
      <p className="text-muted-foreground">Signing in...</p>
    </div>
  )
}
