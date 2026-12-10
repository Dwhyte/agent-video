# Deploy to Cloudflare Workers

The request server runs as a Cloudflare Worker with static assets, built by Workers Builds from Git. Trigger.dev tasks (ffmpeg) and Prisma migrations are separate pipelines and never run in the Cloudflare build.

## How the code splits

| Runs on | What |
| --- | --- |
| Worker (`NITRO_PRESET=cloudflare_module`) | Nuxt SPA, tRPC, MCP (`/mcp`, `/mcp/sse`, `/mcp/message`), OAuth routes |
| Node only (`pnpm dev`, Trigger) | `server/local/*` disk routes, `server/services/uploads/{localUploadStorage,fileUpload}.ts`, `server/services/studio/{shadowEncode,reviewFramesExtract}.ts` |

- `nuxt.config.ts` reads `NITRO_PRESET`. Unset means Node. `/api/media/**` and `/api/uploads/direct` are registered only on Node builds, so the Worker serves uploads and playback from R2 only.
- The build writes `.output/server/wrangler.json` and `.wrangler/deploy/config.json`. Workers Builds' `npx wrangler deploy` follows the second file to the first. That file is the source of truth for the Worker's name, compatibility date and flags (`nodejs_compat`, `no_nodejs_compat_v2`), and bindings. Dashboard edits to those settings are overwritten on the next deploy.
- `keep_vars: true` is set, so plain-text variables added in the dashboard survive deploys. Secrets always survive.
- Prisma: Node keeps the default engine. On the Worker, `server/lib/prisma.ts` and `server/plugins/prisma-worker.ts` create one client per request with `@prisma/adapter-pg`. It connects to the `HYPERDRIVE` binding if present, otherwise `DATABASE_URL`.
- MCP SSE sessions are stored in `mcp_sse_sessions` / `mcp_sse_messages`, so the stream and its POSTs can land in different isolates.
- `@nuxtjs/mcp-toolkit` switches to its Cloudflare transport on this preset. That transport needs `agents` and `@modelcontextprotocol/server`, which are both in `dependencies`.

## Worker project

Workers & Pages → Create → Import a repository. Then, under Settings → Build:

| Setting | Value |
| --- | --- |
| Build command | `pnpm build` |
| Deploy command | `npx wrangler deploy` |
| Non-production branch deploy command | `npx wrangler versions upload` |
| Root directory | `/` |

The Worker must be named `agent-video`. To use another name, set the build variable `CLOUDFLARE_WORKER_NAME` to it. A mismatch makes `wrangler deploy` create a second Worker.

## Variables

A Worker has two variable lists. Build variables (Settings → Build → Variables and secrets) exist only while `pnpm build` runs; `nuxt.config.ts` bakes some of them into `runtimeConfig`. Runtime variables (Settings → Variables and Secrets) are what server code reads through `process.env` on each request. Build variables never reach the running Worker.

| Where | Variables |
| --- | --- |
| Build only | `NITRO_PRESET=cloudflare_module`, `NODE_VERSION=22.22.3`, `STUDIO_OWNER_USER_ID`, `NUXT_PUBLIC_APP_NAME`, `NUXT_PUBLIC_MCP_URL`; optional `NUXT_MCP_OAUTH_CLIENT_ID`, `MCP_ALLOW_STUDIO_OWNER`, `CLOUDFLARE_HYPERDRIVE_ID`, `CLOUDFLARE_WORKER_NAME` |
| Build and runtime | `SUPABASE_URL`, `SUPABASE_KEY`, `NUXT_PUBLIC_SITE_URL` |
| Runtime only (Secret type for keys) | `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ACCOUNT_ID`, `R2_BUCKET`, `R2_ENDPOINT`, `R2_PUBLIC_URL`, `ANTHROPIC_API_KEY`, `TRIGGER_SECRET_KEY` |

Keep secrets out of the build list: anything there that `nuxt.config.ts` reads is baked into the uploaded server bundle. `DIRECT_URL` and `TRIGGER_PROJECT_REF` are not needed on Cloudflare (migrations and the Trigger CLI run elsewhere).

`NUXT_PUBLIC_SITE_URL` is the origin only, such as your custom domain or `https://agent-video.<subdomain>.workers.dev`, with no path.

Never set `UPLOAD_STORAGE`, `NUXT_DEV_HTTPS`, `FFMPEG_PATH` or `FFPROBE_PATH` on Cloudflare.

## Database connection

Pick one:

- **Hyperdrive (recommended).** Create a Hyperdrive config pointing at the Supabase session pooler (port 5432; Hyperdrive does its own pooling). Put its ID in the build variable `CLOUDFLARE_HYPERDRIVE_ID`. The build adds the `HYPERDRIVE` binding, and the Worker prefers it over `DATABASE_URL`. Don't add the binding in the dashboard, because the next deploy removes it.
- **Direct.** With no binding, the Worker connects to `DATABASE_URL`, the transaction pooler on port 6543. This uses one connection per request.

## Before first traffic

Run migrations from your machine or CI against hosted `DIRECT_URL`, never from the Cloudflare build:

```bash
pnpm db:deploy
```

Deploy Trigger tasks separately with `pnpm exec trigger deploy`. The Trigger environment needs `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` and the `R2_*` values.

Supabase Auth: set Site URL to the production origin, and add `<origin>/auth/callback` to the redirect list.

## Local check of the Worker build

```bash
NITRO_PRESET=cloudflare_module pnpm build
# put the runtime variables in .dev.vars at the repo root, then from the repo root:
pnpm exec wrangler dev
```

Delete `.dev.vars` afterwards; it holds secrets.

## After deploy, check

- `/login` → Google or magic link → `/auth/callback`
- Home lists reels (Prisma through the Worker)
- An upload gets an R2 presigned URL, not `/api/uploads/direct`
- Playback uses an R2 URL, not `/api/media/...`
- Creating a reel enqueues `create-shadow`, and the run completes on Trigger
- Notes update live (Realtime)
- An MCP client can connect over `/mcp`, and a legacy SSE client over `/mcp/sse`
