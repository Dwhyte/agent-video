# Deploy to Cloudflare Pages

The request server runs as a Pages Worker. Trigger.dev tasks (ffmpeg) and Prisma migrations are separate pipelines and never run in the Pages build.

## How the code splits

| Runs on | What |
| --- | --- |
| Worker (`NITRO_PRESET=cloudflare_pages`) | Nuxt SPA, tRPC, MCP (`/mcp`, `/mcp/sse`, `/mcp/message`), OAuth routes |
| Node only (`pnpm dev`, Trigger) | `server/local/*` disk routes, `server/services/uploads/{localUploadStorage,fileUpload}.ts`, `server/services/studio/{shadowEncode,reviewFramesExtract}.ts` |

- `nuxt.config.ts` reads `NITRO_PRESET`. Unset means Node. `/api/media/**` and `/api/uploads/direct` are registered only on Node builds, so the Worker serves uploads and playback from R2 only.
- Prisma: Node keeps the default engine. On the Worker, `server/lib/prisma.ts` and `server/plugins/prisma-worker.ts` create one client per request with `@prisma/adapter-pg`. It connects to the `HYPERDRIVE` binding if present, otherwise `DATABASE_URL`.
- MCP SSE sessions are stored in `mcp_sse_sessions` / `mcp_sse_messages`, so the stream and its POSTs can land in different isolates.
- `@nuxtjs/mcp-toolkit` switches to its Cloudflare transport on this preset. That transport needs `agents` and `@modelcontextprotocol/server`, which are both in `dependencies`.

## Pages project

Workers & Pages → Create → Pages → Connect to Git. Use the repo root.

| Setting | Value |
| --- | --- |
| Framework preset | Nuxt |
| Build command | `pnpm build` |
| Build output directory | `dist` |
| Compatibility date | `2026-06-24` |
| Compatibility flags | `nodejs_compat`, `no_nodejs_compat_v2` |

Set the compatibility date and flags under Settings → Runtime for both Production and Preview. These match the `dist/_worker.js/wrangler.json` that Nitro generates; Pages Git builds do not read that file.

## Variables (Production and Preview)

Build-only: `NITRO_PRESET=cloudflare_pages`, `NODE_VERSION=22.22.3`.

Needed at build and runtime: `SUPABASE_URL`, `SUPABASE_KEY`, `NUXT_PUBLIC_APP_NAME`, `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TRIGGER_SECRET_KEY`, `TRIGGER_PROJECT_REF`, `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_ENDPOINT`, `R2_PUBLIC_URL`, `ANTHROPIC_API_KEY`, `STUDIO_OWNER_USER_ID`, `NUXT_PUBLIC_MCP_URL`. Optional: `NUXT_MCP_OAUTH_CLIENT_ID`, `MCP_ALLOW_STUDIO_OWNER`.

`NUXT_PUBLIC_SITE_URL`:
- Production: your custom domain, or `https://<project>.pages.dev`.
- Preview: leave it unset. The config falls back to the per-deploy `CF_PAGES_URL`.

Never set `UPLOAD_STORAGE`, `NUXT_DEV_HTTPS`, `FFMPEG_PATH` or `FFPROBE_PATH` on Pages.

## Database connection

Pick one:

- **Hyperdrive (recommended).** Create a Hyperdrive config pointing at the Supabase session pooler (port 5432; Hyperdrive does its own pooling). Bind it to the Pages project as `HYPERDRIVE` (Settings → Bindings). The Worker prefers it over `DATABASE_URL`.
- **Direct.** With no binding, the Worker connects to `DATABASE_URL`, the transaction pooler on port 6543. This uses one connection per request.

`DATABASE_URL` and `DIRECT_URL` must stay set either way, because `prisma generate` reads them during install.

## Before first traffic

Run migrations from your machine or CI against hosted `DIRECT_URL`, never from the Pages build:

```bash
pnpm db:deploy
```

Deploy Trigger tasks separately with `pnpm exec trigger deploy`. The Trigger environment needs `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and the `R2_*` values.

Supabase Auth: set Site URL to the production origin. Add `https://<project>.pages.dev/auth/callback` and `https://<domain>/auth/callback` to the redirect list, plus a preview wildcard if you use previews.

## Local check of the Pages build

```bash
NITRO_PRESET=cloudflare_pages pnpm build
# put the runtime variables in .dev.vars in the directory you run this from
pnpm exec wrangler pages dev dist --compatibility-date 2026-06-24 \
  --compatibility-flags nodejs_compat --compatibility-flags no_nodejs_compat_v2
```

## After deploy, check

- `/login` → Google or magic link → `/auth/callback`
- Home lists reels (Prisma through the Worker)
- An upload gets an R2 presigned URL, not `/api/uploads/direct`
- Playback uses an R2 URL, not `/api/media/...`
- Creating a reel enqueues `create-shadow`, and the run completes on Trigger
- Notes update live (Realtime)
- An MCP client can connect over `/mcp`, and a legacy SSE client over `/mcp/sse`
