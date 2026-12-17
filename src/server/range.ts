export type ParsedRange =
  { kind: "full" } | { kind: "partial"; start: number; end: number } | { kind: "unsatisfiable" }

/**
 * Parses a single-range HTTP `Range` header against a resource of `size` bytes.
 * Returns inclusive byte offsets. Multi-range and malformed headers are ignored (full response),
 * as allowed by RFC 9110 §14.2; valid ranges outside the resource are "unsatisfiable" (416).
 */
export function parseRangeHeader(header: string | null | undefined, size: number): ParsedRange {
  if (!header) return { kind: "full" }
  const trimmed = header.trim()
  if (!/^bytes=/i.test(trimmed)) return { kind: "full" }
  const spec = trimmed.slice(6).trim()
  if (spec.includes(",")) return { kind: "full" }
  const match = /^(\d*)-(\d*)$/.exec(spec)
  if (!match) return { kind: "full" }
  const [, startRaw, endRaw] = match
  if (startRaw === "" && endRaw === "") return { kind: "full" }
  if (size <= 0) return { kind: "unsatisfiable" }

  if (startRaw === "") {
    const suffix = Number(endRaw)
    if (!Number.isSafeInteger(suffix) || suffix <= 0) return { kind: "unsatisfiable" }
    const start = Math.max(size - suffix, 0)
    return { kind: "partial", start, end: size - 1 }
  }

  const start = Number(startRaw)
  if (!Number.isSafeInteger(start) || start < 0) return { kind: "full" }
  if (start >= size) return { kind: "unsatisfiable" }
  if (endRaw === "") return { kind: "partial", start, end: size - 1 }
  const endRequested = Number(endRaw)
  if (!Number.isSafeInteger(endRequested) || endRequested < start) return { kind: "full" }
  return { kind: "partial", start, end: Math.min(endRequested, size - 1) }
}

/** Matches an If-None-Match header value against an object's ETag(s). */
export function etagMatches(ifNoneMatch: string | null | undefined, etags: string[]): boolean {
  if (!ifNoneMatch) return false
  const trimmed = ifNoneMatch.trim()
  if (trimmed === "*") return true
  const normalize = (value: string) => value.trim().replace(/^W\//i, "").replace(/^"|"$/g, "")
  const candidates = etags.filter(Boolean).map(normalize)
  return trimmed.split(",").some((token) => candidates.includes(normalize(token)))
}
