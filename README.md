# Agent Video

Agentic reel editing for internal dogfooding. Upload footage, review AI drafts, pin timestamped feedback with action tags, batch-submit revisions, and approve finished reels.

## Stack

- Nuxt 4 + Vue 3 + Vuetify 4 + Tailwind v4
- tRPC + Pinia Colada
- Better Auth (magic link + Google OAuth)
- Prisma + PostgreSQL
- Trigger.dev (`generate-first-pass`, `revise-from-pins`)
- Cloudflare R2 uploads (local `.data/uploads` fallback)
- VidIQ MCP (deterministic tool calls)

## Development

```bash
cp .env.example .env
pnpm install
pnpm db:migrate
pnpm dev
```

App runs at `http://localhost:3000` (or HTTPS if certs are configured).

## Routes

- `/queue` — reel list + upload
- `/queue/[reelId]` — player, pins, batch submit, approve
- `/assets` — personal asset bank
- `/settings` — account

## Docs

Product requirements: [`Documentation/prd.md`](Documentation/prd.md)
