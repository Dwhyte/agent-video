# Agent Video

Nuxt 4 app for reel review and agent file handoff.

## Stack

- Nuxt 4, Vue 3, Nuxt UI 4, Tailwind v4
- tRPC, Pinia Colada, Supabase Auth, Prisma (local or hosted Postgres), Trigger.dev
- Supabase Realtime Broadcast (private topics) for app-wide live updates

## Conventions

- Business logic: `server/services/`
- Background jobs: `server/trigger/`
- Realtime publish: `server/lib/broadcast.ts` (service-role REST)
- Realtime subscribe: `app/composables/useAppRealtime.ts`
- Pages: `app/pages/(app)/`
- App chrome: `app/composables/useAppChrome.ts` and `app/components/shell/`
- Control corners: fields and buttons at least 44px tall use `rounded-control` (14px). Short controls (about 30px, including project Upload video, Connect, and the projects chrome) use `rounded-chrome` (8px). Upload icon wells are 40×40 at 11px. `--radius-lg` is 14px and `--radius-xl` is 18px here, and `UButton` forces `rounded-control`, so `rounded-lg` / `rounded-xl` turn those short controls into pills. Full rule: `.cursor/rules/frontend-ui.mdc`.

## Rules and skills

| Area | Location |
| --- | --- |
| Product | `.cursor/rules/agentvideo.mdc` |
| Realtime (Supabase) | `.cursor/rules/realtime-supabase.mdc` + `.cursor/skills/supabase-realtime/` |
| Trigger.dev tasks | `.cursor/skills/trigger-authoring-tasks/` |
| Trigger run UI only | `.cursor/skills/trigger-realtime-and-frontend/` (not reel/version events) |
| UI | `.cursor/rules/frontend-ui.mdc`, official Nuxt UI skill (`npx skills add nuxt/ui`), `tailwindcss-development/` |

## Domain

- Current models: User, Project, Reel, Take, Check, ReviewBatch, LibraryAsset, FootageUsage, AgentConversation, AgentConversationMessage, and MCP identity/audit records.
- Trigger tasks: `create-shadow` and `extract-review-frames` (before/after stills for a delivered review batch). Assistant chat uses the direct conversational service; it does not run an editing agent.
- Do not restore composition versions, source clips, pins, signature books, generation runs, or the retired edit loop.
- Realtime events: `TakeUpdated` and `ProjectReviewUpdated`, published after writes on private user/reel topics.
- Prisma owns schema migrations. Keep migration history intact; obsolete tables are removed through explicit cleanup migrations, never by resetting users or uploads.

## Commands

```bash
pnpm dev              # Local Supabase + environment + migrations + Nuxt + Trigger
pnpm start            # Alias for pnpm dev
pnpm dev:local        # Alias for pnpm dev
pnpm dev:services     # Internal: Nuxt + Trigger using prepared .env.local
pnpm supabase:start   # Native local Supabase, no Docker
pnpm supabase:env     # Generate .env.local from local service endpoints
pnpm db:local:deploy  # Apply Prisma migrations to local DB only
pnpm db:migrate       # Prisma against hosted Postgres
pnpm db:studio        # Prisma Studio
pnpm db:deploy        # Production migrations
pnpm supabase:dashboard
pnpm type-check
```

Local Supabase is available through the project CLI and `supabase/config.toml`. Use `pnpm dev` for the complete local workflow. It starts Supabase, generates `.env.local` and the Prisma client, applies local migrations, then runs Nuxt and Trigger together through concurrently, both explicitly using `.env.local`. Ctrl+C stops Nuxt and Trigger; `pnpm supabase:stop` stops the local database services. Hosted `.env` is preserved; `.env.local` is ignored. Prisma owns application-table migrations. Dev is `http://localhost:3000`. HTTPS is opt-in via `NUXT_DEV_HTTPS=1`.
## Database access

Application tables are server-only: tRPC and Trigger use Prisma; browsers use Supabase Auth and private Realtime Broadcast. New public application tables must enable RLS without browser-access policies and revoke grants from PUBLIC, anon, and authenticated in the same migration. Keep service-role and Prisma server access intact. Never add permissive policies to clear an Advisor warning. Run `pnpm test:db:local` after database security changes; it targets loopback databases only. Realtime channel authorization stays in `realtime.messages` and its ownership-checking function.
