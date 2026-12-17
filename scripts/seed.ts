/**
 * Applies seed/seed.sql to D1.
 *
 *   pnpm seed:local    -> local D1 used by `pnpm dev` / `vite preview` (cf d1 raw <id> --local)
 *   pnpm seed:remote   -> the real `pod` database via the Cloudflare API (cf d1 raw <id>)
 *
 * The seed is idempotent: seeded catalogue rows (created_by IS NULL) are replaced and the FTS5
 * index is rebuilt. No user accounts are created.
 */
import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { dirname, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const DATABASE_ID = "43e9d34e-3264-4b3d-a175-b5f2bce316da"
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
/** Stay well under D1's per-query SQL length limit. */
const MAX_BATCH_BYTES = 40_000
const remote = process.argv.includes("--remote")

/** Splits SQL into statements on top-level semicolons, ignoring semicolons inside string literals. */
function splitStatements(sql: string): string[] {
  const statements: string[] = []
  let current = ""
  let inString = false
  for (let i = 0; i < sql.length; i++) {
    const char = sql[i]
    current += char
    if (char === "'") {
      if (inString && sql[i + 1] === "'") {
        current += sql[i + 1]
        i++
      } else {
        inString = !inString
      }
    } else if (char === ";" && !inString) {
      const statement = current.trim()
      if (statement.length > 0 && !statement.startsWith("--")) statements.push(statement)
      current = ""
    }
  }
  if (current.trim().length > 0) statements.push(current.trim())
  return statements
}

const sql = readFileSync(resolve(ROOT, "seed/seed.sql"), "utf8")
  .split("\n")
  .filter((line) => !line.startsWith("--"))
  .join("\n")
const statements = splitStatements(sql)

const batches: string[] = []
let current = ""
for (const statement of statements) {
  if (current.length + statement.length + 1 > MAX_BATCH_BYTES && current.length > 0) {
    batches.push(current)
    current = ""
  }
  current += `${statement}\n`
}
if (current.trim().length > 0) batches.push(current)

console.log(
  `Seeding ${remote ? "remote" : "local"} D1 with ${statements.length} statements in ${batches.length} batch(es)...`,
)
for (const [index, batch] of batches.entries()) {
  const args = ["d1", "raw", DATABASE_ID, "--sql", batch, ...(remote ? [] : ["--local"])]
  execFileSync("cf", args, { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] })
  console.log(`  ✓ batch ${index + 1}/${batches.length}`)
}
console.log("Done.")
