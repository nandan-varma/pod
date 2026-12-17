import { env } from "cloudflare:workers"
import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { drizzle } from "drizzle-orm/d1"
import * as schema from "@/db/schema"

/**
 * Better Auth instance, built lazily per request from the Worker env so no credentials are
 * read at module load time. Email + password only; sessions live in D1.
 */
export function createAuth() {
  const db = drizzle(env.DB, { schema })
  return betterAuth({
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
    // BETTER_AUTH_URL is the production origin (https://pod.nandanvarma.com) from cloudflare.config.ts;
    // localhost stays trusted for dev/preview, including production-mode builds served on :5173.
    trustedOrigins: [env.BETTER_AUTH_URL, "http://localhost:5173", "http://127.0.0.1:5173"],
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      autoSignIn: true,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
  })
}

export type Auth = ReturnType<typeof createAuth>
