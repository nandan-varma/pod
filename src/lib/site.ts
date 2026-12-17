export const SITE_NAME = "Pod"
export const SITE_TITLE = "Pod — Podcasts worth your ears"
export const SITE_DESCRIPTION =
  "A personal podcast library. Stream fresh episodes from the shows you love, sync your progress across devices, and discover something new."

/**
 * Resolves a path or URL against the current site origin (passed from the request by route loaders,
 * so canonical/OG/JSON-LD URLs always match the host serving the page). Absolute http(s) URLs
 * (publisher artwork and audio) are returned unchanged.
 */
export function absoluteUrl(
  pathOrUrl: string | null | undefined,
  origin: string | null | undefined,
): string | null {
  if (!pathOrUrl) return null
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  if (!origin) return null
  return new URL(pathOrUrl, origin).toString()
}

export function truncate(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, " ").trim()
  if (clean.length <= maxLength) return clean
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`
}
