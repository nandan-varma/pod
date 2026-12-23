import { createFileRoute } from "@tanstack/react-router"

const SITE_URL = "https://pod.nandanvarma.com"

function escapeXml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

export const Route = createFileRoute("/sitemap.xml")({
  server: {
    handlers: {
      GET: async () => {
        const { env } = await import("cloudflare:workers")
        const [shows, episodes] = await Promise.all([
          env.DB.prepare("SELECT slug FROM shows ORDER BY id").all<{ slug: string }>(),
          env.DB.prepare("SELECT slug FROM episodes ORDER BY id").all<{ slug: string }>(),
        ])
        const paths = [
          "/",
          "/shows",
          ...(shows.results ?? []).map((row) => `/shows/${row.slug}`),
          ...(episodes.results ?? []).map((row) => `/episodes/${row.slug}`),
        ]
        const body = [
          '<?xml version="1.0" encoding="UTF-8"?>',
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
          ...paths.map((path) => `  <url><loc>${escapeXml(`${SITE_URL}${path}`)}</loc></url>`),
          "</urlset>",
          "",
        ].join("\n")
        return new Response(body, {
          headers: {
            "content-type": "application/xml; charset=utf-8",
            "cache-control": "public, max-age=3600",
          },
        })
      },
    },
  },
})
