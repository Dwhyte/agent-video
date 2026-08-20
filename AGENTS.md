# Agent Video

Nuxt 4 app for agentic reel editing.

## Stack

- Nuxt 4, Vue 3, Vuetify 4, Tailwind v4
- tRPC, Pinia Colada, Better Auth, Prisma, Trigger.dev
- Soketi (Pusher protocol) for app-wide live updates
- VidIQ MCP (deterministic `callTool`, not an LLM agent)

## Conventions

- Business logic: `server/services/`
- Background jobs: `server/trigger/`
- Realtime publish: `server/lib/broadcast.ts`
- Realtime subscribe: `app/composables/useReelChannel.ts`
- Pages: `app/pages/(app)/`
- Nav: `app/constants/appNav.ts`

## Rules and skills

| Area | Location |
| --- | --- |
| Product | `.cursor/rules/agentvideo.mdc` |
| Realtime (Soketi) | `.cursor/rules/realtime-soketi.mdc` + `.cursor/skills/soketi-realtime/` |
| Trigger.dev tasks | `.cursor/skills/trigger-authoring-tasks/` |
| Trigger run UI only | `.cursor/skills/trigger-realtime-and-frontend/` (not reel/version events) |
| UI | `.cursor/skills/vuetify-development/`, `tailwindcss-development/` |

## Commands

```bash
pnpm dev          # Nuxt + Trigger + Soketi (Docker)
pnpm soketi:dev   # Soketi only
pnpm db:migrate
pnpm type-check
```

Local realtime requires Docker and `certs/` from `pnpm setup:https`. Use `https://localhost:3000` (see README).
