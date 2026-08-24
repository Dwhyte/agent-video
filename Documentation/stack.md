# Stack — we go Node

**Repo:** `/Users/manchild/code/NodeApps/AgentVideo`  
**Not the build target:** `/Users/manchild/code/PHPApps/AgentVideo`

Decided 2026-08-23. The product is a Vue theater + a JS composition engine + long Judge/Execute jobs. That is a TypeScript graph. PHP can call those APIs; it cannot be the preview SDK.

## This repo

- Nuxt 4 + Vue 3 + Vuetify 4 + Tailwind v4
- tRPC + Pinia Colada
- Better Auth (magic link + Google OAuth)
- Prisma + PostgreSQL
- Trigger.dev (`generate-first-pass`, later Execute / Judge runs)
- Soketi + Pusher protocol — live reel status
- Cloudflare R2 (local `.data/uploads` fallback)

## Buy / already have (do not invent)

| Need | Use |
|---|---|
| Multi upload | Extend existing R2 / upload flow (Uppy-equivalent or current presign). Multi-file → **one reel**. |
| Source captions | STT HTTP (Whisper / Deepgram). Not a new product surface. |
| Preview + drag + bake | **Creatomate** interactive preview + render **or** **CE.SDK headless** (Vue). **Hide their timeline.** |
| Judge | Trigger task + LLM + composition JSON |
| Execute | Same engine, **no** LLM choices — assemble the cut list |
| Realtime beats | Existing Soketi broadcast (`private-reels.{reelId}`) |

## Do not use as the compose backend

- Public **VidIQ MCP** (analytics + long→shorts). Keep as a later optional tool, not the editor.
- **Opus / Reap MCP** — same wrong job (repurpose long-form).
- **Remotion** — React. We are Vue.
- **Konva + FFmpeg** — preview-only trap; bake is the real work.

MCPs do not give click-to-drag captions. Agent writes JSON → engine previews → user nudges → same JSON renders.

## Laravel leftover

Do not port Fortify, `laravel/ai` as the editor, or Reverb. Chrome and domain names can be reused; jobs and composition JSON live here next to Trigger.
