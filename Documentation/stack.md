# Stack — Agent Video (Nuxt)

**Repo:** `/Users/manchild/code/NodeApps/AgentVideo`  
**Product:** [product-focus.md](./product-focus.md)  
**Updated:** 2026-10-03

The edit loop (composition JSON, Remotion, in-app bake) is retired. Code for it is still in the tree until stage 1 no longer reads it. Do not extend it.

## This repo

- Nuxt 4 + Vue 3 + Vuetify 4 + Tailwind v4
- tRPC + Pinia Colada. Business logic in `server/services/`
- Supabase Auth (magic link + Google OAuth) + Supabase Postgres via Prisma
- Supabase Realtime Broadcast — private topics, publish from `server/lib/broadcast.ts`
- Cloudflare R2. Browser multipart via presigned URLs. Local `.data/uploads` fallback for dev
- Trigger.dev — stage 1 task is `create-shadow` (ffprobe + ffmpeg)
- MCP in `server/mcp/`. Tools call the same services as tRPC
- Host: Railway for Nuxt. Railway does not run ffmpeg

## Architecture lock

> Nuxt handles humans. Trigger.dev handles work. Supabase handles state. R2 handles bytes. MCP handles agents.

```
Phone or desktop
  → tRPC signs parts
  → browser PUTs straight to R2 (raw/)
  → Trigger create-shadow
  → ffprobe + ffmpeg
  → proxy/ on R2
  → Supabase row + Broadcast
  → signed URL or MCP get_media_url
```

Joan and Cursor fetch the original with a separate tool. Chat agents get the shadow only. Briefs arrive later through `upsert_brief`, not through a Grok-thread parser or a Notion sync. Notion stays the sprint hub.

Preview of a cut, when it exists, is a normal player on the shadow or on a cut Joan uploaded. This app does not encode the edit.

## Stage 1 jobs still in the tree

Reuse these. Retarget keys to `reels/<slug>/raw/` and `reels/<slug>/proxy/`.

- `server/services/uploads/mediaUploadService.ts`
- `server/trpc/routers/uploads.ts`
- `app/lib/directUpload.ts`
- `shared/uploadLimits.ts`
- `server/lib/broadcast.ts`, `useReelChannel`, `useAppRealtime`

`probeSourceClip` reads the whole object into memory. Probe and encode from a signed GET instead.

## Do not add

- Better Auth, Nuxt UI, Neon, or a second database
- Laravel, a separate Express API, Redis, or a second queue
- Remotion, VidIQ, Creatomate, or CE.SDK as the compositor
- FFmpeg inside a Nuxt request, on Railway, or as an in-app editor
- Cloudflare Workers or Nitro-on-Pages as the encoder
- A desktop app or a native iOS uploader
- Drive import, a second media store, or a Notion two-way sync

FFmpeg is the shadow encoder inside Trigger. It is not the cutter. The cut stays with Joan or a Cursor agent.

## Docs

| Doc | Use |
|---|---|
| [product-focus.md](./product-focus.md) | What we are building, stage 1, and what is out |
