import { describe, expect, it } from "vitest"
import { buildFtsQuery } from "@/lib/search-query"

describe("buildFtsQuery", () => {
  it("quotes tokens and prefix-matches the last one", () => {
    expect(buildFtsQuery("artificial intelligence")).toBe('"artificial" "intelligence"*')
    expect(buildFtsQuery("  Ferry   Tales! ")).toBe('"ferry" "tales"*')
  })
  it("neutralizes FTS operators and punctuation", () => {
    expect(buildFtsQuery('foo" OR "bar')).toBe('"foo" "or" "bar"*')
    expect(buildFtsQuery("NEAR(a b)")).toBe('"near" "a" "b"*')
    expect(buildFtsQuery("a-b_c")).toBe('"a" "b" "c"*')
  })
  it("returns null when there is nothing searchable", () => {
    expect(buildFtsQuery("")).toBeNull()
    expect(buildFtsQuery("   !!! ")).toBeNull()
  })
  it("caps the number of tokens", () => {
    const query = buildFtsQuery("one two three four five six seven eight nine ten")
    expect(query?.split(" ")).toHaveLength(8)
  })
})
