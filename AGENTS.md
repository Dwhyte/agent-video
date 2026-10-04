# Agent Video

Nuxt 4 app for agentic reel editing.

## Stack

- Nuxt 4, Vue 3, Nuxt UI 4, Tailwind v4
- tRPC, Pinia Colada, Supabase Auth, Prisma (hosted Postgres), Trigger.dev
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
pnpm dev              # Nuxt + Trigger (hosted Supabase)
pnpm db:migrate       # Prisma against hosted Postgres
pnpm db:studio        # Prisma Studio
pnpm db:deploy        # Production migrations
pnpm supabase:dashboard
pnpm type-check
```

Hosted Supabase required (`DATABASE_URL`, `DIRECT_URL`, `SUPABASE_*`). Dev is `http://localhost:3000`. HTTPS is opt-in via `NUXT_DEV_HTTPS=1`.