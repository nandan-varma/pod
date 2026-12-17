import type { CloudflareConfig } from "cf/config"

export default {
  worker: {
    name: "pod",
    compatibilityDate: "2026-12-17",
    assets: {
      notFoundHandling: "single-page-application",
    },
  },
} satisfies CloudflareConfig
