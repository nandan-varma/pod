# Pod

A podcast web app: browse the podcast table, search podcasts, stream episodes in the browser, and upload new episodes to Supabase Storage. Built as a Vite + React single-page app with Supabase Auth (PKCE, browser client) and Supabase Realtime Database/Storage.

## Routes

- `/` — home
- `/login` — email + password sign in / sign up (sign up sends a confirmation link to `/auth/callback`)
- `/auth/callback` — client-side landing route for email confirmation / magic links; supabase-js exchanges the `?code=` for a session (`detectSessionInUrl`, PKCE), then continues to `/protected`
- `/protected` — podcast list, search and audio player (requires a session)
- `/upload` — upload an audio file to the `pods` Storage bucket or add a podcast by URL (requires a session)

`/protected` and `/upload` are guarded client-side by `RequireAuth`, which waits for the initial `onAuthStateChange` session event before rendering (signed-out visitors are redirected to `/login` without a flash of protected content).

## Getting started

```bash
pnpm install
cp .env.example .env.local # fill in your Supabase project URL and anon key
pnpm dev
```

The Supabase URL and anon key are public build-time values read from `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (validated once in `src/lib/supabase.ts`).

### Supabase dashboard settings

In your Supabase project under **Authentication → URL Configuration**:

- **Site URL**: `https://pod.nandanvarma.workers.dev` (or `http://localhost:5173` while developing locally)
- **Redirect URLs**: add `https://pod.nandanvarma.workers.dev/auth/callback` (and `http://localhost:5173/auth/callback` for local development)

## Deploy

A static SPA served as an assets-only Cloudflare Worker (`pod`) at https://pod.nandanvarma.workers.dev. The `VITE_SUPABASE_*` variables are public build-time values and must be present when building.

```bash
pnpm build
pnpm deploy
```

## Built with

- [Vite](https://vite.dev) + [React Router](https://reactrouter.com) — SPA routing
- [React](https://react.dev) 19 + TypeScript
- [Supabase](https://supabase.com) (`@supabase/supabase-js`) — Auth (PKCE), Postgres table reads/inserts, Storage
- [Tailwind CSS](https://tailwindcss.com) 4 + shadcn/ui components
- [react-h5-audio-player](https://github.com/lhz516/react-h5-audio-player) — audio playback
- [Cloudflare Workers](https://workers.cloudflare.com) — static hosting
