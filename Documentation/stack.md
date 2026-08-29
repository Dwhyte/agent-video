# Stack — Agent Video (Nuxt)

**Repo:** `/Users/manchild/code/NodeApps/AgentVideo`  
**Sibling reference (not build target):** `/Users/manchild/code/PHPApps/AgentVideo`

**Updated:** 2026-08-28

## This repo

- Nuxt 4 + Vue 3 + Vuetify 4 + Tailwind v4
- tRPC + Pinia Colada
- Better Auth (magic link + Google OAuth)
- Prisma + PostgreSQL
- Trigger.dev (`generate-first-pass`, `revise-from-pins`, `render-reel-version`)
- Soketi + Pusher protocol — live reel status
- Cloudflare R2 (local `.data/uploads` fallback)
- Remotion Player island (`app/remotion/`) for live preview
- In-process `renderMedia` in Trigger for **Publish** bake (Lambda optional later)

## Architecture lock

SignatureBook constrains. The mapper / LLM writes **composition JSON** on `Version`. Remotion executes that JSON on frames. Nuxt + tRPC + Trigger own domain, jobs, and files.

```
Vue editor → Version.composition (schema 1)
           → Remotion Player (preview, free)
           → Publish → render-reel-version → renderMedia → MP4 on R2
```

Preview never encodes. **Bake on Publish**, not every Run.

## Do not use as the compose backend

- **VidIQ** (or any hosted compositor) as the editor
- **Creatomate / CE.SDK** as the compositor
- **Laravel rewrite** for the product shell
- **Cloudflare Workers / Nitro-on-Pages** as the encoder
- **Desktop app** for bake
- **FFmpeg** as the compositor (probe/transcode only is fine)

## Remotion integration

- Compositions are React (`.tsx`) under `app/remotion/`
- Vue wrapper in `ReelPlayerStage` per [Remotion Vue guide](https://www.remotion.dev/docs/vue)
- Same `inputProps` for Player and bake; clip URLs resolved at serialize/render time (not stored on Version)
- Vite React plugin scoped to `app/remotion/**/*.tsx`; disable `oxc.jsx.refresh` for Vue SFCs

## Docs

| Doc | Use |
|---|---|
| [prd.md](./prd.md) | Product requirements |
| [agentic-composition-flow.md](./agentic-composition-flow.md) | Composition + agent + Remotion flow |
| [reels/reel-editor.md](./reels/reel-editor.md) | Editor UI + timeline |
| [locked-product.md](./locked-product.md) | Bin / Judge / Execute product lock |
