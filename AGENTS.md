# Agent Video

Nuxt 4 app for agentic reel editing.

## Stack

- Nuxt 4, Vue 3, Vuetify 4, Tailwind v4
- tRPC, Pinia Colada, Better Auth, Prisma, Trigger.dev
- VidIQ MCP (deterministic `callTool`, not an LLM agent)

## Conventions

- Business logic: `server/services/`
- Background jobs: `server/trigger/`
- Pages: `app/pages/(app)/`
- Nav: `app/constants/appNav.ts`

## Rules

- `.cursor/rules/agentvideo.mdc` — product conventions
- Trigger.dev skills in `.cursor/skills/trigger-*`

## Commands

```bash
pnpm dev
pnpm db:migrate
pnpm type-check
```
