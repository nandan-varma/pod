import { createClient } from "@supabase/supabase-js"

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const missingConfig = (
  [
    ["VITE_SUPABASE_URL", supabaseUrl],
    ["VITE_SUPABASE_ANON_KEY", supabaseAnonKey],
  ] as const
)
  .filter(([, value]) => !value?.trim())
  .map(([name]) => name)

if (missingConfig.length > 0) {
  throw new Error(
    `Missing Supabase configuration: ${missingConfig.join(", ")}. Set these variables at build time (see .env.example).`,
  )
}

// Browser-only SPA client: PKCE flow with the session persisted in localStorage.
// `detectSessionInUrl` lets supabase-js exchange the `code` on /auth/callback.
export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    flowType: "pkce",
    detectSessionInUrl: true,
    persistSession: true,
    autoRefreshToken: true,
  },
})
