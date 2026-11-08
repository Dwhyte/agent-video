# Prompt for Claude: build the Evie Player from the exported design

Paste everything below the line into Claude Code, opened at the AgentVideo repo root, with the exported `Evie Player Explorations.html` attached.

---

You're building the Evie review Player in this repo (Nuxt 4, Vue 3, Nuxt UI 4, Tailwind v4, tRPC + Pinia Colada, Supabase Realtime). The attached HTML is the design spec. Match its layout, spacing, type and states. Build on the existing data and actions only. Don't invent fields.

Read these first: `AGENTS.md`, `Documentation/stack.md`, `Documentation/product-focus.md`, `.cursor/rules/frontend-ui.mdc`, `.cursor/rules/agentvideo.mdc`.

## What to build (frames in the design)

- **4a, desktop.** Top bar: back, `Projects / {project}` on the left. The live version status sits on the right. There's no agent pill and no share button. Left column (560px, `#050505`) holds the player: version badge + meta, a 9:16 video, a scrubber with note dots, controls (play, time, 1×, volume, fullscreen). The right column is the thread: date dividers, the user's note bubbles ("3 notes on V1" with timecode rows), agent replies with a version row (thumb, `V3`, length · N changes, play state), a before/after list per fix, and the live working card. At the bottom: the Next batch tray, suggestion chips, and a composer with the This moment / Whole reel toggle, the batch switch, Send now and Send.
- **4b / 4c, 3a–3d, iPhone.** The player sits on top and the thread is a sheet under it, which collapses to a one-line peek. The header shows the title and a version line (`V3 · 12 min ago`). The status chip appears only while the agent is working: spinner + `V4` + `1 of 2`, plus a 2px yellow progress line under the header. While waiting for pickup the chip shows a grey dot + `V4 · Waiting`. There's no chip when idle or ready.
- Stages to support: notes queued → sent / waiting → working → new version ready (the player switches to it).

## Data — use what exists

- Read: `useProjectReview(projectId)` in `app/features/review/queries.ts` (`review.project`). Extend that payload on the server if the Player needs more. Don't add a second query.
- Write (`server/trpc/routers/review.ts`): `createNote` (takeId, timeSeconds, text), `editNote`, `deleteNote`, `sendNotes` (takeId), `setPreferences` (`batch` | `immediate`, which drives the batch switch), `dispute`.
- Live: subscribe with `useAppRealtime` / `useReelChannel` to `ProjectReviewUpdated` and `TakeUpdated`, then invalidate the review query. No polling.
- Media: signed URL for the take's shadow (`app/lib/mediaPreview.ts`, the same source as `get_media_url`). Never play the raw original in the browser.

## The status: only what Evie really knows

Every live line maps to an MCP call the agent already makes. Don't show an ETA or made-up narration.

- Sent, not picked up → `Waiting` (grey).
- `get_review_batch` called → working begins.
- `update_review_batch` → each note's step (Checking / Done). Progress = notes done ÷ (notes + 1 for upload).
- `record_check_reply` → reply text in the thread.
- `begin_render_upload` → "Upload V{n}" active. `complete_render_upload` → the new take exists, the version row appears, and the player switches to it.

Put this mapping in one pure function, e.g. `app/features/review/batchStatus.ts`, with a unit test. Desktop status, the phone chip and the working card all read from it.

## Components

Put them under `app/components/player/`: `PlayerPage` (route), `PlayerVideo`, `PlayerScrubber` (note dots: open = yellow ring, fixed = grey fill), `PlayerStatus` (desktop inline + phone chip variants), `ThreadList`, `ThreadNoteBubble`, `ThreadAgentReply`, `ThreadWorkingCard`, `NextBatchTray`, `Composer`. Use one responsive page, desktop at `lg` and up and the sheet layout below. Route: replace the stub at `app/pages/[workspace]/takes/[id].vue`, or add `projects/[project]/review.vue` and link from Overview's "Review V3". Pick one and tell me.

## Styling rules

- Dark tokens from the design: bg `#0a0a0a`, player column `#050505`, surfaces `#141414` / `#1a1a1a`, borders `#1c1c1c` / `#262626`, text `#fafafa` / `#a3a3a3` / `#737373`. Working = `#facc15`, done = `#4ade80`, accent `#6a78ff`. Map these to the existing Nuxt UI / Tailwind theme vars where they already exist. Don't hardcode duplicates.
- Corners follow `AGENTS.md`: short controls `rounded-chrome`, 44px+ `rounded-control`. Mobile hit targets ≥44px.
- Agent name and logo come from the project's connected agent, not a hardcoded "Claude".

## Video player

Use a native `<video>` with our own controls (see the note below on JW Player). Wrap it in `PlayerVideo` so the engine can be swapped later. It exposes `currentTime`, `duration`, `play/pause`, `seek(t)` and emits `timeupdate`. The scrubber, the note timecodes and "Note at 0:13…" all read `currentTime` from it.

## Done when

- `pnpm type-check` and tests pass, and the `batchStatus` unit test covers every stage.
- With local dev running, sending notes from the composer moves through Waiting → working → ready as a real agent calls the MCP tools. Nothing is faked on a timer.
- Short summary of the files you changed and anything in the design you couldn't back with real data.
