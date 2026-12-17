/**
 * Downloads the public-domain LibriVox recordings listed in scripts/seed-config.ts and uploads
 * them to the pod-audio R2 bucket so the seeded R2 episodes stream through the Worker Range route.
 *
 * Usage:
 *   pnpm seed:r2            # upload to the local R2 state used by preview / cf dev
 *   pnpm seed:r2 --remote   # upload to the real pod-audio bucket (requires cf auth)
 */
import { execFileSync } from "node:child_process"
import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { ARCHIVE_DOWNLOAD_BASE, PUBLIC_DOMAIN_EPISODES, PUBLIC_DOMAIN_SHOW } from "./seed-config"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const BUCKET = "pod-audio"
const USER_AGENT = "PodSeedR2/1.0 (+https://pod.nandanvarma.workers.dev)"
const remote = process.argv.includes("--remote")

async function download(url: string): Promise<Uint8Array> {
  const res = await fetch(url, { headers: { "user-agent": USER_AGENT }, redirect: "follow" })
  if (!res.ok) throw new Error(`Download failed (${res.status}) for ${url}`)
  return new Uint8Array(await res.arrayBuffer())
}

async function main() {
  const workDir = mkdtempSync(join(tmpdir(), "pod-r2-seed-"))
  console.log(
    `Uploading ${PUBLIC_DOMAIN_EPISODES.length} public-domain recordings to ${remote ? "remote" : "local"} R2 bucket "${BUCKET}"...`,
  )
  try {
    let total = 0
    for (const episode of PUBLIC_DOMAIN_EPISODES) {
      const url = `${ARCHIVE_DOWNLOAD_BASE}${episode.archiveFile}`
      const bytes = await download(url)
      if (bytes.byteLength < 10_000) throw new Error(`Unexpectedly small file for ${episode.slug}`)
      const file = join(workDir, episode.archiveFile)
      writeFileSync(file, bytes)
      total += bytes.byteLength
      const args = [
        "r2",
        "objects",
        "put",
        episode.r2Key,
        "--bucket-name",
        BUCKET,
        "--file",
        file,
        "--content-type",
        "audio/mpeg",
        ...(remote ? [] : ["--local"]),
      ]
      execFileSync("cf", args, { cwd: ROOT, stdio: ["ignore", "ignore", "inherit"] })
      console.log(
        `  ✓ ${episode.r2Key} (${(statSync(file).size / 1024 / 1024).toFixed(2)} MB) — ${PUBLIC_DOMAIN_SHOW.title}`,
      )
    }
    console.log(
      `Done: ${(total / 1024 / 1024).toFixed(2)} MB uploaded to ${remote ? "remote" : "local"} R2.`,
    )
  } finally {
    rmSync(workDir, { recursive: true, force: true })
  }
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
