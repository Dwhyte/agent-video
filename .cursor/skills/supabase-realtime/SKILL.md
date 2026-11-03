---
name: supabase-realtime
description: >
  App-wide realtime for AgentVideo via Supabase Realtime Broadcast (private
  topics), @nuxtjs/supabase in Vue, and server/lib/broadcast.ts REST publish.
  Activate when adding live reel/version updates, private channel policy, or
  wiring Trigger tasks to push browser events. NOT for Trigger.dev run
  subscriptions — use trigger-realtime-and-frontend for useRealtimeRun only.
---

# Supabase Realtime Broadcast (AgentVideo)

Trigger.dev runs jobs; **Supabase Realtime pushes app events** to the browser. Do not use Trigger realtime for take status or review-round updates.

## Architecture

```
Browser (useSupabaseClient) ←wss→ Supabase Realtime
Nuxt tRPC ← JWT Bearer ← Supabase Auth session
Trigger tasks + reelService → POST /realtime/v1/api/broadcast (service role)
RLS on realtime.messages → can_subscribe_realtime_topic(topic)
```

Local or hosted Supabase. Disable **Allow public access** in Realtime settings.

## Key files

| Role | Path |
| --- | --- |
| Publish (REST) | `server/lib/broadcast.ts` |
| Browser subscribe | `app/composables/useAppRealtime.ts`, `useReelChannel.ts` |
| Event types | `app/types/realtime.ts` |
| Channel policy SQL | `prisma/schema/migrations/*supabase_auth_uuid*` |

## Channels and events

- `users:{userId}` — library card live sublines (`useAppRealtime`)
- `reels:{reelId}` — open reel theater (`useReelChannel`)

Subscribe with `{ config: { private: true } }`. Events:

- `TakeUpdated` — committed take/proxy status and metadata.
- `ProjectReviewUpdated` — project ID and update timestamp; invalidate review queries.

Publish **after** Prisma writes. Swallow broadcast errors in tasks — down Realtime must not fail encoding or review writes.

## Env

Server (Nuxt + Trigger): `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_ROLE_KEY`.

Client: `@nuxtjs/supabase` reads `SUPABASE_URL` and `SUPABASE_KEY`.

## Common mistakes

1. **Polling for reel status** — use `useReelChannel` / `useAppRealtime`, not `setInterval` + tRPC reload.
2. **Trigger realtime for app state** — `useRealtimeRun` is for one run handle, not reel/version domain events.
3. **Public channels** — always `private: true`; policy on `realtime.messages`.
4. **Client INSERT on topics** — browsers subscribe only; publish with service role.
5. **Per-card reel subscriptions on the library** — one `users:{userId}` topic fans out to all cards.
6. **postgres_changes for shaped payloads** — keep explicit `ReelRunUpdated` broadcast after service writes.

## Adding a new live event

1. Add payload type in `app/types/realtime.ts` if the client needs it.
2. Add `broadcast(...)` call in the service or Trigger task after DB commit.
3. Bind the event in `useAppRealtime`.
4. Extend `can_subscribe_realtime_topic()` only if a new private topic pattern is needed.
