import { bindings, defineConfig, defineWorker } from "cf/config"

export default defineConfig(({ mode }) => ({
  worker: defineWorker({
    name: "pod",
    entrypoint: "@tanstack/react-start/server-entry",
    compatibilityDate: "2026-12-17",
    observability: { enabled: true },
    env: {
      DB: bindings.d1({ id: "43e9d34e-3264-4b3d-a175-b5f2bce316da", name: "pod" }),
      AUDIO: bindings.r2({ name: "pod-audio" }),
      AUTH_RATE_LIMIT: bindings.rateLimit({
        namespace: "1001",
        simple: { limit: 20, period: 60 },
      }),
      UPLOAD_RATE_LIMIT: bindings.rateLimit({
        namespace: "1002",
        simple: { limit: 120, period: 60 },
      }),
      BETTER_AUTH_SECRET: bindings.secret(),
      UPLOADER_EMAILS: bindings.secret(),
      BETTER_AUTH_URL: bindings.text(
        mode === "production" ? "https://pod.nandanvarma.workers.dev" : "http://localhost:5173",
      ),
    },
  }),
}))
