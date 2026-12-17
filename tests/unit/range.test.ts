import { describe, expect, it } from "vitest"
import { etagMatches, parseRangeHeader } from "@/server/range"

describe("parseRangeHeader", () => {
  const size = 1000

  it("returns full when no header is present", () => {
    expect(parseRangeHeader(null, size)).toEqual({ kind: "full" })
    expect(parseRangeHeader("", size)).toEqual({ kind: "full" })
  })

  it("parses closed byte ranges and clamps the end to the resource size", () => {
    expect(parseRangeHeader("bytes=0-1023", size)).toEqual({ kind: "partial", start: 0, end: 999 })
    expect(parseRangeHeader("bytes=0-99", size)).toEqual({ kind: "partial", start: 0, end: 99 })
    expect(parseRangeHeader("bytes=999-999", size)).toEqual({
      kind: "partial",
      start: 999,
      end: 999,
    })
  })

  it("parses open-ended and suffix ranges", () => {
    expect(parseRangeHeader("bytes=500-", size)).toEqual({ kind: "partial", start: 500, end: 999 })
    expect(parseRangeHeader("bytes=-100", size)).toEqual({ kind: "partial", start: 900, end: 999 })
    expect(parseRangeHeader("bytes=-5000", size)).toEqual({ kind: "partial", start: 0, end: 999 })
  })

  it("reports unsatisfiable ranges", () => {
    expect(parseRangeHeader("bytes=1000-", size)).toEqual({ kind: "unsatisfiable" })
    expect(parseRangeHeader("bytes=1500-2000", size)).toEqual({ kind: "unsatisfiable" })
    expect(parseRangeHeader("bytes=-0", size)).toEqual({ kind: "unsatisfiable" })
    expect(parseRangeHeader("bytes=0-0", 0)).toEqual({ kind: "unsatisfiable" })
  })

  it("ignores malformed, reversed, multi-range and non-byte ranges", () => {
    expect(parseRangeHeader("items=0-10", size)).toEqual({ kind: "full" })
    expect(parseRangeHeader("bytes=0-10, 20-30", size)).toEqual({ kind: "full" })
    expect(parseRangeHeader("bytes=500-100", size)).toEqual({ kind: "full" })
    expect(parseRangeHeader("bytes=-", size)).toEqual({ kind: "full" })
    expect(parseRangeHeader("bytes=abc-def", size)).toEqual({ kind: "full" })
  })
})

describe("etagMatches", () => {
  it("matches strong, weak, wildcard and list forms", () => {
    expect(etagMatches('"abc"', ['"abc"'])).toBe(true)
    expect(etagMatches('W/"abc"', ['"abc"'])).toBe(true)
    expect(etagMatches("abc", ["abc"])).toBe(true)
    expect(etagMatches("*", ['"abc"'])).toBe(true)
    expect(etagMatches('"zzz", "abc"', ["abc"])).toBe(true)
    expect(etagMatches('"zzz"', ['"abc"'])).toBe(false)
    expect(etagMatches(null, ['"abc"'])).toBe(false)
  })
})
