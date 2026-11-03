# Agent Video

Nuxt 4 app for agentic reel editing.

## Stack

- Nuxt 4, Vue 3, Nuxt UI 4, Tailwind v4
- tRPC, Pinia Colada, Supabase Auth, Prisma (local or hosted Postgres), Trigger.dev
- Supabase Realtime Broadcast (private topics) for app-wide live updates
- VidIQ MCP (deterministic `callTool`, not an LLM agent)

## Conventions

- Business logic: `server/services/`
- Background jobs: `server/trigger/`
- Realtime publish: `server/lib/broadcast.ts` (service-role REST)
- Realtime subscribe: `app/composables/useReelChannel.ts`, `useAppRealtime.ts`
- Pages: `app/pages/(app)/`
- Nav: `app/constants/appNav.ts`

## Rules and skills

| Area | Location |
| --- | --- |
| Product | `.cursor/rules/agentvideo.mdc` |
| Realtime (Supabase) | `.cursor/rules/realtime-supabase.mdc` + `.cursor/skills/supabase-realtime/` |
| Trigger.dev tasks | `.cursor/skills/trigger-authoring-tasks/` |
| Trigger run UI only | `.cursor/skills/trigger-realtime-and-frontend/` (not reel/version events) |
| UI | Official Nuxt UI skill (`npx skills add nuxt/ui`), `tailwindcss-development/` |

## Commands

```bash
pnpm start            # Local Supabase + environment + migrations + Nuxt + Trigger
pnpm dev              # Nuxt + Trigger using .env
pnpm dev:local        # Nuxt + Trigger using isolated .env.local
pnpm supabase:start   # Native local Supabase, no Docker
pnpm supabase:env     # Generate .env.local from local service endpoints
pnpm db:local:deploy  # Apply Prisma migrations to local DB only
pnpm db:migrate       # Prisma against hosted Postgres
pnpm db:studio        # Prisma Studio
pnpm db:deploy        # Production migrations
pnpm supabase:dashboard
pnpm type-check
```

Local Supabase is available through the project CLI and `supabase/config.toml`. Use `pnpm start` for the complete local workflow. It starts Supabase, generates `.env.local` and the Prisma client, applies local migrations, then runs Nuxt and Trigger together. Ctrl+C stops Nuxt and Trigger; `pnpm supabase:stop` stops the local database services. Hosted `.env` is preserved; `.env.local` is ignored. Prisma owns application-table migrations. Dev is `http://localhost:3000`. HTTPS is opt-in via `NUXT_DEV_HTTPS=1`.
## Database access

Application tables are server-only: tRPC and Trigger use Prisma; browsers use Supabase Auth and private Realtime Broadcast. New public application tables must enable RLS without browser-access policies and revoke grants from PUBLIC, anon, and authenticated in the same migration. Keep service-role and Prisma server access intact. Never add permissive policies to clear an Advisor warning. Run `pnpm test:db:local` after database security changes; it targets loopback databases only. Realtime channel authorization stays in `realtime.messages` and its ownership-checking function.
