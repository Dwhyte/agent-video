---
name: soketi-realtime
description: >
  App-wide realtime for AgentVideo via Soketi (Pusher Protocol v7), pusher-js in
  Vue, and server/lib/broadcast.ts. Activate when adding live reel/version
  updates, private channel auth, replacing polling, or wiring Trigger tasks to
  push browser events. NOT for Trigger.dev run subscriptions — use
  trigger-realtime-and-frontend for useRealtimeRun / metadata streams only.
---

# Soketi realtime (AgentVideo)

This repo uses **Soketi** as the WebSocket server (Laravel Reverb equivalent). Trigger.dev runs jobs; **Soketi pushes app events** to the browser. Do not use Trigger realtime for reel status, pin resolution, or queue list updates.

## External references

- [Soketi docs](https://docs.soketi.app/) — install, env, Laravel Echo client notes (same Pusher protocol)
- [Soketi + Laravel Broadcasting](https://docs.soketi.app/getting-started/backend-configuration/laravel-broadcasting.md)
- [Soketi + Laravel Echo client](https://docs.soketi.app/getting-started/client-configuration/laravel-echo.md) — `enabledTransports: ['ws', 'wss']` required
- [Pusher Channels protocol](https://pusher.com/docs/channels/library_auth_reference/pusher-websockets-protocol/) — private channel auth shape

There is no first-party Cursor skill for Soketi; this project skill is the source of truth.

## Architecture

```
Browser (pusher-js) ←wss→ Soketi :6001 (mkcert TLS in Docker)
Nuxt POST /api/broadcasting/auth (BetterAuth cookies)
Trigger tasks + reelService → pusher HTTPS → Soketi
```

Local dev: `pnpm setup:https` then `pnpm dev` (Nuxt + Trigger + `docker compose -f docker-compose.soketi.yml up`). Docker must be running. Soketi mounts `certs/` for WSS so HTTPS pages can subscribe without mixed-content errors.

Production (not built yet): Trigger Cloud cannot reach localhost Soketi — tasks must POST an internal Nuxt broadcast route; that webhook is out of scope until deploy.

## Key files

| Role | Path |
| --- | --- |
| Publish (HTTP) | `server/lib/broadcast.ts` |
| Channel auth | `server/api/broadcasting/auth.post.ts` |
| Browser client | `app/plugins/soketi.client.ts` |
| Subscribe helper | `app/composables/useReelChannel.ts` |
| Event types | `app/types/realtime.ts` |
| Soketi container | `docker-compose.soketi.yml` |

## Channels and events

- `private-reels.{reelId}` — owner via `getReelForUser`
- `private-users.{userId}` — auth route ready; subscribe when list pages need live cards

Events (no PHP class prefix):

- `ReelStatusUpdated` — `{ reelId, status }`
- `VersionReady` — `{ reelId, versionId, versionNumber }`

Publish **after** Prisma writes. Swallow broadcast errors in tasks — a down Soketi must not fail VidIQ work.

## Env

Server (Nuxt + Trigger): `PUSHER_APP_ID`, `PUSHER_APP_KEY`, `PUSHER_APP_SECRET`, `PUSHER_HOST`, `PUSHER_PORT`, `PUSHER_SCHEME`.

Client (public): `NUXT_PUBLIC_PUSHER_KEY`, `NUXT_PUBLIC_PUSHER_HOST`, `NUXT_PUBLIC_PUSHER_PORT`, `NUXT_PUBLIC_PUSHER_SCHEME`.

Keys must match `docker-compose.soketi.yml` / `SOKETI_DEFAULT_APP_*`.

## Common mistakes

1. **Polling for reel status** — use `useReelChannel`, not `setInterval` + tRPC reload.
2. **Trigger realtime for app state** — `useRealtimeRun` is for one run handle, not reel/version domain events.
3. **HTTP auth URLs with HTTPS Nuxt** — magic links use `getSiteUrl()`; `http://` links hit an HTTPS-only dev server (`ERR_EMPTY_RESPONSE`). Keep `BETTER_AUTH_URL` and `NUXT_PUBLIC_PUSHER_SCHEME` on **`https`** when `certs/` exist.
4. **HTTPS Nuxt + ws Soketi without TLS** — mixed content blocks the socket. Mount mkcert certs in `docker-compose.soketi.yml` (`SOKETI_SSL_*`) and set `PUSHER_SCHEME=https`.
5. **Alpine Soketi + `SOKETI_SSL_*`** — `latest-16-alpine` segfaults (exit 139) because musl cannot run BoringSSL. Use `quay.io/soketi/soketi:1.6-16-debian`. That crash also kills `pnpm dev` (`concurrently -k`).
6. **Public channels for reels** — always `private-reels.*` with auth.
7. **Nitro `defineWebSocketHandler`** — do not add a second socket stack; use Soketi only.
8. **Missing `enabledTransports: ['ws', 'wss']`** on `pusher-js` — without it, client may fall back to transports Soketi rejects.

## Adding a new live event

1. Add payload type in `app/types/realtime.ts` if the client needs it.
2. Add `broadcast(...)` call in the service or Trigger task after DB commit.
3. Bind the event in `useReelChannel` or a new composable.
4. Extend `server/api/broadcasting/auth.post.ts` only if a new private channel pattern is needed.
