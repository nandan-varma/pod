/** Comma-separated uploader allow-list from the UPLOADER_EMAILS secret. */
export function parseUploaderEmails(raw: string | undefined | null): string[] {
  return (raw ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter((email) => email.length > 0)
}

export function isUploaderEmail(
  email: string | undefined | null,
  raw: string | undefined | null,
): boolean {
  if (!email) return false
  return parseUploaderEmails(raw).includes(email.trim().toLowerCase())
}
