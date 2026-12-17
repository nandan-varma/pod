/** Turns a user query into a safe FTS5 MATCH expression (quoted tokens, prefix match on the last token). */
export function buildFtsQuery(raw: string): string | null {
  const tokens = raw
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length > 0)
    .slice(0, 8)
  if (tokens.length === 0) return null
  return tokens
    .map((token, index) => `"${token.replace(/"/g, "")}"${index === tokens.length - 1 ? "*" : ""}`)
    .join(" ")
}
