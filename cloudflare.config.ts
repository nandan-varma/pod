import { bindings, defineConfig, defineWorker } from "cf/config"

export default defineConfig(({ mode }) => {
  const isProduction = mode === "production"

  return {
    worker: defineWorker({
      name: "pod",
      entrypoint: "@tanstack/react-start/server-entry",
      compatibilityDate: "2026-12-17",
      // Production builds attach the pod.nandanvarma.com custom domain; dev/preview stay local-only.
      domains: isProduction ? ["pod.nandanvarma.com"] : [],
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
          isProduction ? "https://pod.nandanvarma.com" : "http://localhost:5173",
        ),
      },
    }),
  }
})
