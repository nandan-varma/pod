import { describe, expect, it } from "vitest"
import { isUploaderEmail, parseUploaderEmails } from "@/server/uploaders"

describe("uploader allow-list", () => {
  it("parses comma-separated emails, trimming spaces and lowercasing", () => {
    expect(parseUploaderEmails(" Alice@Example.com , bob@example.com,, ")).toEqual([
      "alice@example.com",
      "bob@example.com",
    ])
  })

  it("treats missing or empty configuration as an empty allow-list", () => {
    expect(parseUploaderEmails(undefined)).toEqual([])
    expect(parseUploaderEmails(null)).toEqual([])
    expect(parseUploaderEmails("   ")).toEqual([])
  })

  it("authorizes only listed emails, case-insensitively", () => {
    const list = "alice@example.com, BOB@example.com"
    expect(isUploaderEmail("alice@example.com", list)).toBe(true)
    expect(isUploaderEmail("  Bob@Example.com ", list)).toBe(true)
    expect(isUploaderEmail("eve@example.com", list)).toBe(false)
    expect(isUploaderEmail("alice@example.com.evil.com", list)).toBe(false)
    expect(isUploaderEmail(null, list)).toBe(false)
    expect(isUploaderEmail("alice@example.com", "")).toBe(false)
    expect(isUploaderEmail("alice@example.com", undefined)).toBe(false)
  })
})
