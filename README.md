# Agent Video

A Nuxt app for reel review and agent file handoff. Upload originals, create lightweight video shadows, leave timestamped notes, and send review rounds to a connected assistant. Editing happens in the user's agent tools; the app tracks the files, notes, replies, and returned renders.

## Stack

- Nuxt 4, Vue 3, Nuxt UI 4, Tailwind v4
- tRPC and Pinia Colada
- Supabase Auth, Postgres through Prisma, private Realtime Broadcast
- Cloudflare R2, with `.data/uploads` for local development
- Trigger.dev: `create-shadow` for video proxies and posters
- MCP tools for media handoff and review rounds
- Direct conversational assistant service, without editing tools or Trigger chat sessions

## Local development

```bash
pnpm install
pnpm dev
```

`pnpm dev` starts native local Supabase, generates the ignored `.env.local`, applies Prisma migrations locally, then runs Nuxt and Trigger. Both Nuxt and Trigger explicitly load `.env.local`, and their logs are labeled `[nuxt]` and `[trigger]`. `pnpm start` and `pnpm dev:local` are compatibility aliases for `pnpm dev`. Hosted `.env` is preserved. Stop Nuxt and Trigger with Ctrl+C; stop Supabase separately with `pnpm supabase:stop`.

Configure local Google credentials through `supabase/config.toml` and its referenced environment variables. Google's redirect URI is the local Supabase Auth callback (`<local API URL>/auth/v1/callback`); the app callback is `/auth/callback`. In hosted Supabase, configure Google and email delivery in the Auth dashboard.

## Backend domain

The application uses projects, reels, takes, timestamped checks/notes, review batches, library assets, footage usage, agent conversations, and MCP identity/audit records. Supabase owns authentication identities. Prisma owns application migrations, including removal of retired tables; retain migration history.

The old composition editor, source clips, pins, signature books, generation runs, transcription pipeline, and rendering workers have been removed. They are not part of the current backend.

Private `TakeUpdated` and `ProjectReviewUpdated` broadcasts refresh Colada queries. Application tables are server-only: tRPC, MCP, and Trigger access them through Prisma. Browsers use Supabase Auth and private realtime subscriptions.

## Verification

```bash
pnpm test
pnpm test:db:local
pnpm type-check
pnpm build
```

`test:db:local` verifies the current table set, browser access restrictions, realtime ownership, review delivery, OAuth, and conversation ownership against loopback Supabase only. It creates and cleans up its own fixtures.

Use `pnpm db:local:deploy` for local migrations. `pnpm db:deploy` uses the configured environment and is intended for a deliberate deployment. Neither command resets application data.
