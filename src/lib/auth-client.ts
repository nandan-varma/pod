import { createAuthClient } from "better-auth/react"

// Browser requests go to the same origin serving the app; SSR never issues auth requests (loaders
// resolve the viewer), so no origin is needed on the server.
export const authClient = createAuthClient({
  ...(typeof window === "undefined" ? {} : { baseURL: window.location.origin }),
})

export function authErrorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object") {
    const record = error as { message?: string; code?: string; status?: number }
    if (
      record.code === "USER_ALREADY_EXISTS" ||
      record.message?.toLowerCase().includes("already exists")
    ) {
      return "An account with this email already exists. Try signing in instead."
    }
    if (record.code === "INVALID_EMAIL_OR_PASSWORD" || record.status === 401) {
      return "That email and password combination doesn't match our records."
    }
    if (record.status === 429) return "Too many attempts. Please wait a minute and try again."
    if (record.message) return record.message
  }
  return fallback
}
