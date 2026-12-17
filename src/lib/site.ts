export const SITE_URL = "https://pod.nandanvarma.workers.dev"
export const SITE_NAME = "Pod"
export const SITE_TITLE = "Pod — Podcasts worth your ears"
export const SITE_DESCRIPTION =
  "A personal podcast library. Stream fresh episodes from the shows you love, sync your progress across devices, and discover something new."

export function absoluteUrl(pathOrUrl: string | null | undefined): string | null {
  if (!pathOrUrl) return null
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl
  return new URL(pathOrUrl, SITE_URL).toString()
}

export function truncate(text: string, maxLength: number): string {
  const clean = text.replace(/\s+/g, " ").trim()
  if (clean.length <= maxLength) return clean
  return `${clean.slice(0, maxLength - 1).trimEnd()}…`
}
