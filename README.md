# Pod

A personal podcast app: discover shows, stream episodes in a persistent player, sync your progress across devices, and publish your own episodes straight to Cloudflare R2. Fully rewritten as a server-rendered **TanStack Start** app running on a single Cloudflare Worker with **D1**, **R2**, **Better Auth** and **Workers Rate Limiting**.

Live at https://pod.nandanvarma.com (custom domain attached to the Worker on production deploys; the workers.dev URL remains available).

## Features

- **Discover** — editorial home page with a featured episode, featured shows, category chips and the latest episodes from the whole library.
- **Shows & episodes** — show pages with feed/credit panels (source feed, license, attribution), episode pages with shareable URLs, canonical links plus per-episode Open Graph / Twitter meta tags and JSON-LD (`PodcastEpisode`). All canonical/OG/JSON-LD URLs are built from the request origin at runtime, so they follow whichever host serves the app (`pod.nandanvarma.com`, workers.dev or localhost) with no hardcoded site URL.
- **Instant search** — FTS5 full-text index over show and episode titles + descriptions, ranked with `bm25`. Open the command palette with `⌘K` / `Ctrl+K` or `/`.
- **Persistent global player** — survives navigation; play/pause, seek bar with buffered progress, skip ±15s/30s, playback speed (0.75×–2×), volume/mute, Up Next queue, Media Session API (lock screen / hardware keys), keyboard shortcuts (`Space`/`K` play-pause, `←`/`→` seek 5s, `Shift+←/→` or `J`/`L` ±15s, `M` mute, `[`/`]` speed), and a mobile mini player that expands into a full-screen sheet.
- **Resume position** — stored in `localStorage` for guests and synced to D1 (`playback_progress`) for signed-in listeners, powering the "Continue listening" row.
- **Accounts** — Better Auth email + password. Signed-in listeners get synced progress, a library page (Continue listening, Up Next, Following, Favorites), show follows and episode favorites.
- **Uploading** — restricted to the emails in the `UPLOADER_EMAILS` secret. Drag-and-drop audio (client-side duration extraction, 8 MB multipart chunks to R2, progress, pause/resume across reloads, cancel) or add an episode by external audio URL. Uploaders can create shows and edit/delete their own episodes and shows from the Studio.
- **Light / dark / system theme**, responsive from 360 px, skeletons, optimistic UI, designed empty / error / 404 states, visible focus rings, WCAG AA contrast, reduced-motion support.

## Stack

| Layer          | Choice                                                                                                    |
| -------------- | --------------------------------------------------------------------------------------------------------- |
| Framework      | TanStack Start (React 19, file routes, server functions, SSR)                                             |
| Build          | Vite 8 + `@cloudflare/vite-plugin` via the `cf` CLI (`cloudflare.config.ts`)                              |
| Hosting        | One Cloudflare Worker (`pod`), `compatibilityDate: 2026-12-17`, observability on, no Workers Cache        |
| Database       | Cloudflare D1 (`DB`) + Drizzle ORM / drizzle-kit migrations (`migrations/`) + FTS5 search                 |
| Object storage | Cloudflare R2 (`AUDIO` → bucket `pod-audio`): audio, covers, multipart uploads, Range streaming           |
| Auth           | Better Auth 1.7 (email + password, Drizzle adapter on SQLite/D1) built lazily per request                 |
| Rate limiting  | Workers Rate Limiting bindings (`AUTH_RATE_LIMIT`, `UPLOAD_RATE_LIMIT`)                                   |
| UI             | Tailwind CSS v4, shadcn/ui (New York, Radix), lucide-react, sonner, Inter + Playfair Display (Fontsource) |
| Data fetching  | TanStack Router loaders + server functions, TanStack Query for client search                              |
| Validation     | zod 4 (shared between forms and server)                                                                   |
| Tests          | Vitest (server logic, validation, player utils) + Playwright (built-Worker smoke + screenshots)           |

## Routes

| Route               | Type            | Description                                                                                                |
| ------------------- | --------------- | ---------------------------------------------------------------------------------------------------------- |
| `/`                 | page            | Home: featured episode, Continue listening (signed in), featured shows, categories, fresh episodes         |
| `/shows`            | page            | All shows with category filter (`?category=`)                                                              |
| `/shows/$slug`      | page            | Show details, episode list, follow button, source feed / license / attribution panel                       |
| `/episodes/$slug`   | page            | Episode page: play, save, queue, share, description, license/attribution, more from the show, OG + JSON-LD |
| `/login`, `/signup` | page            | Better Auth email + password                                                                               |
| `/library`          | page (auth)     | Continue listening, Up Next queue, followed shows, favorites                                               |
| `/upload`           | page (uploader) | Publish an episode (file upload or external URL); non-uploaders see an "Uploader access required" state    |
| `/studio`           | page (uploader) | Edit / delete the episodes and shows you published                                                         |
| `/*`                | page            | Designed 404                                                                                               |

### API routes

| Endpoint                             | Methods     | Notes                                                                                                                                                                                                   |
| ------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/api/auth/*`                        | GET, POST   | Better Auth handler (base path `/api/auth`); POST is rate-limited by IP via `AUTH_RATE_LIMIT` (429 + `Retry-After`)                                                                                     |
| `/api/audio/*`                       | GET, HEAD   | Streams R2 audio keys (`audio/`, `public-domain/`) with `Accept-Ranges`, single Range (`206` + `Content-Range`), `416` for unsatisfiable ranges, `ETag`/`If-None-Match` (`304`), immutable cache header |
| `/api/covers/*`                      | GET, HEAD   | Same Range/ETag treatment for stored cover images (`covers/`)                                                                                                                                           |
| `/api/cover`                         | POST        | Upload a cover (uploader only; JPEG/PNG/WebP/GIF/AVIF, ≤ 5 MB, magic-byte + declared-type check)                                                                                                        |
| `/api/uploads/init`                  | POST        | Start an R2 multipart upload (uploader + rate limit) → `201 { id, key, partSize, chunkCount }`                                                                                                          |
| `/api/uploads/:id`                   | GET, DELETE | Resume state (uploaded parts) / abort and cancel                                                                                                                                                        |
| `/api/uploads/:id/parts/:partNumber` | PUT         | Upload one chunk (raw body; ≤ 50 MB, exact expected size, 8 MB parts)                                                                                                                                   |
| `/api/uploads/:id/complete`          | POST        | Complete the R2 multipart upload; fails with 400 if parts are missing                                                                                                                                   |
| `/api/progress`                      | GET, POST   | `?episodeId=` read / upsert listening progress for the signed-in user                                                                                                                                   |
| `/api/search?q=`                     | GET         | FTS5 search over shows + episodes (bm25 ranked)                                                                                                                                                         |

Status codes: `400` validation, `401` unauthenticated, `403` not an uploader, `404` missing episode/show/upload/object, `409` upload state conflict, `413` payload too large, `416` bad Range, `429` rate limited, `502` R2 multipart error.

## Local development

```bash
pnpm install
cp .dev.vars.example .dev.vars        # set BETTER_AUTH_SECRET and UPLOADER_EMAILS (fake values are fine)
pnpm db:migrate:local                 # apply migrations/ to local D1 (.cloudflare/state)
pnpm seed:local                       # idempotent seed/seed.sql (12 shows + public-domain showcase)
pnpm seed:r2                          # download the 4 LibriVox recordings and upload them to local R2
pnpm dev                              # Vite + Cloudflare Vite plugin on http://localhost:5173
```

Local secrets live in `.dev.vars` (gitignored). Only the two secrets are needed locally; `BETTER_AUTH_URL` is set per mode in `cloudflare.config.ts` (`http://localhost:5173` outside production, `https://pod.nandanvarma.com` for production builds).

### Built-Worker preview

```bash
pnpm build
pnpm exec vite preview --port 5173 --strictPort
```

The preview serves the production build from `.cloudflare/output/v1/workers/default/` with local D1/R2 state from `.cloudflare/state`. Port 5173 is used so it matches `BETTER_AUTH_URL` for non-production modes and the auth trusted origins.

## Cloudflare resources & deployment

`cloudflare.config.ts` declares the Worker and all bindings. In production mode it also sets `domains: ["pod.nandanvarma.com"]`; the `nandanvarma.com` zone lives in the same Cloudflare account, so `cf deploy` attaches the custom domain automatically (no manual DNS record needed). Non-production modes declare no custom domains.

| Binding              | Kind            | Value                                                                   |
| -------------------- | --------------- | ----------------------------------------------------------------------- |
| `DB`                 | D1              | id `43e9d34e-3264-4b3d-a175-b5f2bce316da`, name `pod`                   |
| `AUDIO`              | R2              | bucket `pod-audio`                                                      |
| `AUTH_RATE_LIMIT`    | Rate limit      | namespace `1001`, 20 requests / 60 s                                    |
| `UPLOAD_RATE_LIMIT`  | Rate limit      | namespace `1002`, 120 requests / 60 s                                   |
| `BETTER_AUTH_SECRET` | Secret          | Better Auth signing secret (generate with `openssl rand -base64 32`)    |
| `UPLOADER_EMAILS`    | Secret          | Comma-separated allow-list of uploader emails (never committed)         |
| `BETTER_AUTH_URL`    | Text (per mode) | production: `https://pod.nandanvarma.com`; dev: `http://localhost:5173` |

One-time setup (the owner does this; this branch does not deploy):

```bash
# 1. Secrets
cf workers secrets update BETTER_AUTH_SECRET --worker pod --text "$(openssl rand -base64 32)"
cf workers secrets update UPLOADER_EMAILS --worker pod --text "you@example.com,other@example.com"

# 2. Schema + seed (remote)
pnpm db:migrate                       # cf d1 migrations apply 43e9d34e-3264-4b3d-a175-b5f2bce316da
pnpm seed:remote                      # cf d1 raw <id> --sql ... (batched seed/seed.sql)
pnpm seed:r2 -- --remote              # cf r2 objects put pod-audio ... (4 public-domain MP3s)

# 3. Build & deploy
pnpm deploy                           # cf deploy (builds with vite and deploys the Worker)
```

`seed/seed.sql` is a batch of plain SQL statements, so any D1 runner works, e.g. `wrangler d1 execute pod --remote --file seed/seed.sql` or `cf d1 raw <id> --sql "$(cat seed/seed.sql)"` (the `seed:remote` script batches statements to stay under D1's query size limit).

## Database

Drizzle schema: `src/db/schema.ts`; migrations: `migrations/` (`pnpm db:generate` after schema edits).

- `user`, `session`, `account`, `verification` — Better Auth tables.
- `shows` — slug (unique), title, author, description, website, `feed_url` (source RSS feed for imported shows), license, attribution, artwork, language, explicit, featured, `created_by` → user (SET NULL), timestamps (integer ms).
- `categories`, `show_categories` — many-to-many with cascading deletes.
- `episodes` — slug (unique), show_id (CASCADE), title, description, `audio_kind` (`r2` | `external`), `audio_source` (R2 key or external URL), mime, size, duration, published_at, artwork, episode number, guid, license, attribution, created_by (SET NULL). CHECK constraints enforce valid `audio_kind`, non-blank title/source and non-negative duration; unique `(show_id, guid)`.
- `playback_progress` — (user_id, episode_id) PK, position, duration, completed, updated_at.
- `show_subscriptions`, `episode_favorites`, `queue_items` — per-user follows, favorites and ordered Up Next queue.
- `uploads` — R2 multipart upload state (upload id, key, filename, content type, size, part size, JSON parts, status).
- Indexes cover each query path: `episodes(published_at)`, `episodes(show_id, published_at)`, `playback_progress(user_id, updated_at)`, queue/subscription/favorite lookups, etc.
- `search_fts` — FTS5 virtual table (title + description, `porter unicode61`) kept in sync by `AFTER INSERT/UPDATE/DELETE` triggers on `shows` and `episodes` (migration `0001_fts.sql`).

All foreign keys use explicit `ON DELETE` rules (CASCADE for user/episode/show-owned rows, SET NULL for catalogue authors).

## Showcase seed

`scripts/build-seed.ts` (`pnpm seed:build`) fetches the RSS feeds below with `feedsmith`, validates each feed (parses, ≥ 5 episodes with audio, artwork ≥ 1000 px or declared compatible, enclosures answer HEAD/Range), takes the 10 most recent episodes and writes a deterministic, idempotent `seed/seed.sql`. No copyrighted audio is ever copied into R2: imported episodes stream from the publisher's own enclosure URL (`audio_kind = 'external'`), and artwork URLs are stored as published.

| Show                | Categories                 | Source feed                                              | License / attribution                            |
| ------------------- | -------------------------- | -------------------------------------------------------- | ------------------------------------------------ |
| Hidden Brain        | Science, Society & Culture | https://feeds.simplecast.com/kwWc0lhf                    | © publisher (feed copyright), streamed from feed |
| Science Vs          | Science                    | https://feeds.megaphone.fm/sciencevs                     | © Spotify Studios, streamed from feed            |
| Hard Fork           | Technology, News           | https://feeds.simplecast.com/l2i9YnTd                    | © The New York Times, streamed from feed         |
| Syntax              | Technology                 | https://feed.syntax.fm/rss                               | © publisher, streamed from feed                  |
| 99% Invisible       | Design, Arts               | https://feeds.simplecast.com/BqbsxVfO                    | © Roman Mars / Stitcher, streamed from feed      |
| Not Just the Tudors | History                    | https://feeds.acast.com/public/shows/not-just-the-tudors | © History Hit, streamed from feed                |
| Throughline         | History, Society & Culture | https://feeds.npr.org/510333/podcast.xml                 | © NPR, streamed from feed                        |
| Global News Podcast | News                       | https://podcasts.files.bbci.co.uk/p02nq0gn.rss           | © BBC World Service, streamed from feed          |
| This American Life  | Storytelling               | https://www.thisamericanlife.org/podcast/rss.xml         | © This American Life, streamed from feed         |
| Radiolab            | Storytelling, Science      | https://feeds.simplecast.com/EmVW7VGp                    | © WNYC Studios, streamed from feed               |
| Switched on Pop     | Music, Arts                | https://feeds.megaphone.fm/switchedonpop                 | © publisher, streamed from feed                  |
| Planet Money        | Society & Culture          | https://feeds.npr.org/510289/podcast.xml                 | © NPR, streamed from feed                        |

Every show page displays its source feed link, license and attribution; every episode stores and shows its own license + attribution + external audio source.

### Public-domain showcase (rehosted in R2)

**Grimms' Fairy Tales** — LibriVox volunteers reading the Brothers Grimm, public-domain dedication (archive.org/details/grimms_english_librivox, 64 kbps MP3). Four recordings are rehosted in the `pod-audio` bucket under `public-domain/grimms-fairy-tales/` by `scripts/seed-r2.ts` (`pnpm seed:r2` for local R2, `pnpm seed:r2 -- --remote` for production) to exercise the upload/Range path:

| Episode                           | Duration | License                                           | Attribution                                                       |
| --------------------------------- | -------- | ------------------------------------------------- | ----------------------------------------------------------------- |
| The Old Man and His Grandson      | 1:40     | Public domain (LibriVox public domain dedication) | LibriVox volunteers — archive.org/details/grimms_english_librivox |
| The Fox and the Cat               | 2:32     | Public domain                                     | same                                                              |
| The Straw, the Coal, and the Bean | 2:51     | Public domain                                     | same                                                              |
| The Fox and the Horse             | 3:27     | Public domain                                     | same                                                              |

All public-domain episodes are streamed through `/api/audio/public-domain/...` with the same Range/ETag handling as uploaded audio.

## Upload flow (R2 multipart)

1. Client computes duration from the audio element's metadata, then `POST /api/uploads/init` with filename, content type and size (uploader auth + rate limit + type/size validation).
2. Worker calls `AUDIO.createMultipartUpload(key, { httpMetadata, customMetadata })` and stores the session in `uploads`.
3. Client slices the file into 8 MB chunks and `PUT`s each to `/api/uploads/:id/parts/:partNumber`; the Worker checks the exact expected part length (≤ 50 MB, part numbers ≤ 10 000), calls `resumeMultipartUpload().uploadPart()` and records `{ partNumber, etag }` in D1. The session is remembered in `localStorage`, so choosing the same file after a reload/pause resumes from the next missing part (the status endpoint reports uploaded parts).
4. `POST /api/uploads/:id/complete` verifies every part is present and calls `resumeMultipartUpload().complete(parts)`.
5. The metadata form (zod validated, shared client/server) posts to the `createEpisode` server function, which verifies the upload belongs to the user, is completed and exists in R2 before publishing. `DELETE /api/uploads/:id` aborts an in-progress upload.
6. Covers go through `POST /api/cover` (single request, ≤ 5 MB, magic-byte check) and are served immutably from `/api/covers/covers/<id>.<ext>`.

## Auth & permissions

- **Listeners**: sign up / sign in with email + password (Better Auth, session cookie). Server functions and API routes resolve the session from request cookies; progress, favorites, follows and queue are scoped to `user.id`.
- **Uploaders**: `isUploaderEmail(email, env.UPLOADER_EMAILS)` (comma-separated secret, trimmed, case-insensitive). Enforced in the upload/cover API routes (401/403), in every catalogue server function (create/update/delete show or episode), and in the UI (`/upload` and `/studio` show an access-required state for other signed-in users). Ownership checks restrict editing/deleting to the user who created the show/episode; deleting an episode/show also removes its uploaded audio/cover objects from R2.
- **Rate limits**: `AUTH_RATE_LIMIT` on `POST /api/auth/*` (per client IP), `UPLOAD_RATE_LIMIT` on uploader endpoints (per user).

## Design system

The UI follows the `ui-ux-pro-max` design-system search for a podcast library (dark-first audio palette, warm accent, editorial typography):

- **Palette** — light: warm paper `#FAF7F2`, ink `#17141F`, deep indigo primary `#2C2560`, vermilion brand/CTA `#C2410C`; dark: near-black indigo `#0C0B12`, card `#15141F`, periwinkle primary `#C9C4FF`, orange brand `#FB923C`. All token pairs target ≥ 4.5:1 text contrast.
- **Type** — Inter Variable for UI, Playfair Display Variable for editorial headings, tabular numerals for times and progress.
- **Spacing/radius** — 4 px base scale, generous editorial sections, 2xl/3xl rounded cover art and pills.
- **Motion** — subtle rise-in on the hero, hover lift on cards, equalizer/animation utilities, everything disabled under `prefers-reduced-motion`.
- **Components** — shadcn/ui (New York) via the CLI: button, badge, card, skeleton, dialog, sheet, dropdown-menu, input, textarea, label, select, tabs, slider, tooltip, scroll-area, separator, avatar, command, sonner, alert-dialog, progress.

## Tests

```bash
pnpm test             # Vitest: range parsing, uploader auth, storage/part helpers, zod validation, FTS query building, player utils
pnpm test:e2e         # Playwright smoke + screenshots against the built Worker preview
```

Playwright expects the preview server at `http://localhost:5173` (it starts `vite preview` itself if none is running, or reuses a running one), local D1 migrated + seeded, local R2 seeded, and `.dev.vars` with `UPLOADER_EMAILS` containing `uploader@example.com` (the fake local secret). Tests cover: seeded home + command-palette FTS search + episode meta/JSON-LD, R2 Range 206 / 416 and progress persistence, a real WAV upload through multipart (with cover upload, duration detection, playback, Range, server progress sync, favorite/queue, FTS search, Studio edit and delete), and non-uploader 403/access-required states. Screenshots are written to `POD_SCREENSHOT_DIR` (default `test-results/screenshots`): `home`, `episode`, `command-palette`, `upload`, `player-expanded-mobile` in light and dark.

## Project layout

```
cloudflare.config.ts        Worker + bindings (cf CLI)
vite.config.ts              cloudflare() + tanstackStart() + tailwindcss() + react()
drizzle.config.ts           drizzle-kit (schema -> migrations/)
migrations/                 0000_init.sql, 0001_fts.sql (FTS5 + triggers)
seed/seed.sql               committed, idempotent showcase data
scripts/                    build-seed.ts, seed.ts, seed-r2.ts, seed-config.ts
src/db/schema.ts            Drizzle schema
src/server/                 auth, db, queries, server functions, R2 serving, upload handlers, auth/session
src/routes/                 TanStack Start file routes + API server routes
src/components/             UI components (player, command palette, episode/show cards, publish form, studio manager, shadcn ui/)
src/lib/                    formatting, validation, player utils, upload client, theme, auth client
tests/unit, tests/e2e      Vitest + Playwright
```
