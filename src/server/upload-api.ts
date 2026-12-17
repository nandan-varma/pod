import { env } from "cloudflare:workers"
import { createAuth } from "@/server/auth"
import { errorResponse } from "@/server/http"
import { isUploaderEmail } from "@/server/uploaders"

export interface UploadUser {
  id: string
  email: string
  name: string
}

export type UploadAuthResult =
  { user: UploadUser; error?: never } | { user?: never; error: Response }

/** Authenticates the request, requires an uploader email and applies the upload rate limit. */
export async function authorizeUploader(request: Request): Promise<UploadAuthResult> {
  const auth = createAuth()
  const session = await auth.api.getSession({ headers: request.headers })
  if (!session?.user) {
    return { error: errorResponse(401, "Sign in to manage uploads.") }
  }
  const user = session.user as { id: string; email: string; name: string }
  if (!isUploaderEmail(user.email, env.UPLOADER_EMAILS)) {
    return { error: errorResponse(403, "Uploader access is required to upload audio.") }
  }
  const { success } = await env.UPLOAD_RATE_LIMIT.limit({ key: user.id })
  if (!success) {
    return {
      error: errorResponse(429, "Too many upload requests. Please wait a minute and try again.", {
        headers: { "retry-after": "60" },
      }),
    }
  }
  return { user }
}
