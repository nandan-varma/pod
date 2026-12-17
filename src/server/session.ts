import { env } from "cloudflare:workers"
import { getRequestHeaders } from "@tanstack/react-start/server"
import { createAuth } from "@/server/auth"
import { isUploaderEmail } from "@/server/uploaders"

export interface SessionUser {
  id: string
  name: string
  email: string
  image?: string | null
}

/** Resolves the signed-in user from the current server-function request cookies. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const auth = createAuth()
  const session = await auth.api.getSession({ headers: getRequestHeaders() })
  return (session?.user as SessionUser | undefined) ?? null
}

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser()
  if (!user) throw new Error("UNAUTHORIZED")
  return user
}

export function canUpload(user: { email?: string | null } | null | undefined): boolean {
  return isUploaderEmail(user?.email, env.UPLOADER_EMAILS)
}

export async function requireUploader(): Promise<SessionUser> {
  const user = await getSessionUser()
  if (!user) throw new Error("UNAUTHORIZED")
  if (!canUpload(user)) throw new Error("FORBIDDEN")
  return user
}
