# Agent Video

Agentic reel editing for internal dogfooding. Upload footage, review AI drafts, pin timestamped feedback with action tags, batch-submit revisions, and approve finished reels.

## Stack

- Nuxt 4 + Vue 3 + Vuetify 4 + Tailwind v4
- tRPC + Pinia Colada
- Supabase Auth (magic link + Google OAuth) + hosted Postgres
- Trigger.dev (`generate-first-pass`, `revise-from-pins`)
- Supabase Realtime Broadcast — live reel status and library card progress
- Cloudflare R2 uploads (local `.data/uploads` fallback)
- VidIQ MCP (deterministic tool calls)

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

Trigger tasks and `reelService` publish `ReelRunUpdated` to private topics `users:{userId}` and `reels:{reelId}` after Prisma writes. The library subscribes via `useAppRealtime`; the reel editor via `useReelChannel`.

- Publish: [`server/lib/broadcast.ts`](server/lib/broadcast.ts)
- Subscribe: [`app/composables/useAppRealtime.ts`](app/composables/useAppRealtime.ts), [`useReelChannel.ts`](app/composables/useReelChannel.ts)

Agent guidance: [`.cursor/skills/supabase-realtime/SKILL.md`](.cursor/skills/supabase-realtime/SKILL.md).

## Routes

- `/` — home + recent reels
- `/projects` — project folders
- `/reels/[reelId]` — editor (Ask rail, player, Run, Publish)
- `/assets` — personal asset bank
- `/discover` — discovery (stub)
- `/settings` — account

## Docs

Start at [`Documentation/README.md`](Documentation/README.md).
