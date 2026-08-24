# Agent Video

Agentic reel editing for internal dogfooding. Upload footage, review AI drafts, pin timestamped feedback with action tags, batch-submit revisions, and approve finished reels.

## Stack

- Nuxt 4 + Vue 3 + Vuetify 4 + Tailwind v4
- tRPC + Pinia Colada
- Better Auth (magic link + Google OAuth)
- Prisma + PostgreSQL
- Trigger.dev (`generate-first-pass`, `revise-from-pins`)
- Soketi + Pusher protocol (`pusher` / `pusher-js`) — live reel status and version updates
- Cloudflare R2 uploads (local `.data/uploads` fallback)
- VidIQ MCP (deterministic tool calls)

## Development

```bash
cp .env.example .env
pnpm setup:https   # mkcert certs in certs/ — required for https://localhost:3000
pnpm install
pnpm db:migrate
pnpm dev
```

**Requirements:** Docker running locally (Soketi starts via `docker-compose.soketi.yml` with TLS from `certs/`).

`pnpm dev` starts three processes:

| Process | Role |
| --- | --- |
| `nuxt` | App + tRPC + channel auth (`https://localhost:3000` when certs exist) |
| `trigger` | Background jobs |
| `soketi` | WSS on port **6001** (mkcert certs mounted in Docker) |

App URL: **`https://localhost:3000`**. Auth URLs (`BETTER_AUTH_URL`, `NUXT_PUBLIC_SITE_URL`) and Pusher schemes must use **`https`** when certs are present — magic links built with `http://` fail with `ERR_EMPTY_RESPONSE` against the HTTPS dev server.

Standalone Soketi: `pnpm soketi:dev`

## Environment

Copy from `.env.example`. Realtime vars must match [docker-compose.soketi.yml](docker-compose.soketi.yml):

| Variable | Side | Purpose |
| --- | --- | --- |
| `PUSHER_APP_*` | Server | HTTP publish + HMAC auth (Nuxt + Trigger) |
| `NUXT_PUBLIC_PUSHER_*` | Browser | `pusher-js` connection |
| `SOKETI_DEFAULT_APP_*` | Docker | Soketi container credentials |

If `PUSHER_APP_*` is unset, broadcasts no-op (jobs still complete).

## Realtime

Trigger tasks and `reelService` publish to `private-reels.{reelId}` after Prisma writes. The reel editor subscribes via `useReelChannel` — no polling.

- Publish: [`server/lib/broadcast.ts`](server/lib/broadcast.ts)
- Auth: [`server/api/broadcasting/auth.post.ts`](server/api/broadcasting/auth.post.ts)
- Client: [`app/plugins/soketi.client.ts`](app/plugins/soketi.client.ts)

Agent guidance: [`.cursor/skills/soketi-realtime/SKILL.md`](.cursor/skills/soketi-realtime/SKILL.md). External docs: [Soketi](https://docs.soketi.app/), [Pusher protocol](https://pusher.com/docs/channels/library_auth_reference/pusher-websockets-protocol/).

## Routes

- `/` — home + recent reels
- `/projects` — project folders
- `/reels` — reels list + upload (`/queue` redirects here)
- `/reels/[reelId]` — editor (Ask rail, player, Run, Publish)
- `/assets` — personal asset bank
- `/discover` — discovery (stub)
- `/settings` — account

## Docs

Start at [`Documentation/README.md`](Documentation/README.md).

| Doc | Use |
| --- | --- |
| [`Documentation/locked-product.md`](Documentation/locked-product.md) | Locked spec (2026-08-23) — read first |
| [`Documentation/claude-design-brief.md`](Documentation/claude-design-brief.md) | Claude Design paste |
| [`Documentation/prd.md`](Documentation/prd.md) | Engineering PRD |
| [`Documentation/stack.md`](Documentation/stack.md) | Why this repo, not Laravel |
