# Agent Video

Review Reel briefs, upload footage from your phone, and leave a note on a moment in the cut. Your content agent writes the brief; an editing agent cuts. This app does not replace that chat and it does not edit the video.

Stage 1 is the file path: upload the original to R2, make a shadow copy, and hand agents a signed URL over MCP. Product and build order: [`Documentation/product-focus.md`](Documentation/product-focus.md). Stack lock: [`Documentation/stack.md`](Documentation/stack.md).

The frontend shell is a blank home plus bottom nav. Server code for the old edit loop may remain until the stage 1 backend pass; do not extend it.

## Stack

- Nuxt 4 + Vue 3 + Nuxt UI 4 + Tailwind v4
- tRPC + Pinia Colada
- Supabase Auth (magic link + Google OAuth) + hosted Postgres via Prisma
- Supabase Realtime Broadcast
- Cloudflare R2 (local `.data/uploads` fallback)
- Trigger.dev — stage 1 task is `create-shadow` (ffprobe + ffmpeg)
- MCP in `server/mcp/`

## Development

```bash
cp .env.example .env   # hosted Supabase DATABASE_URL, DIRECT_URL, SUPABASE_*
pnpm install
pnpm db:migrate
pnpm dev
```

`pnpm dev` starts Nuxt + Trigger.dev on **`http://localhost:3000`**. Local HTTPS is opt-in (`NUXT_DEV_HTTPS=1` + `pnpm setup:https`).

| Script | Role |
| --- | --- |
| `pnpm db:studio` | Prisma Studio (hosted DB) |
| `pnpm db:deploy` | Apply migrations in production |
| `pnpm supabase:dashboard` | Open Supabase project dashboard |

### Auth URLs (two different places)

Google OAuth returns to **your Site URL** (`http://localhost:3000/?code=...`). That is expected. The app then routes to `/auth/callback`.

**Supabase → Authentication → URL Configuration:**

- Site URL: `http://localhost:3000`
- Redirect URLs:
  - `http://localhost:3000`
  - `http://localhost:3000/auth/callback`

**Google Cloud Console → Authorized redirect URIs** (the read-only Supabase Google “Callback URL”):

- `https://<project-ref>.supabase.co/auth/v1/callback`

Do not put `localhost` in Google Cloud redirect URIs. Google sends the user to Supabase; Supabase then sends them to Site URL.

## Realtime

Publish goes through [`server/lib/broadcast.ts`](server/lib/broadcast.ts) (service-role REST) onto private topics. Subscribe with [`useAppRealtime`](app/composables/useAppRealtime.ts) and [`useReelChannel`](app/composables/useReelChannel.ts).

The old editor emits `ReelRunUpdated` on `users:{userId}` and `reels:{reelId}`. Stage 1 retargets that path at take `proxyStatus`. Do not poll.

Agent guidance: [`.cursor/skills/supabase-realtime/SKILL.md`](.cursor/skills/supabase-realtime/SKILL.md).

## Routes in the app today

- `/` — blank home (reel list comes later)
- `/settings` — account
- `/login`, `/auth/callback` — Supabase Auth
