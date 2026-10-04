# Product focus — Agentic Reel Studio

**Status:** Locked for what we are building. October 3, 2026.  
**Owner:** Darren. **Reviewer:** Bernadette.  
**This repo:** AgentVideo (Nuxt). This doc is the product. Stage 1 is the build.

`stack.md` still describes the old edit-loop app (composition JSON, Remotion, pins as edit ops, in-app bake). That product is retired. The stack underneath it stays.

## What this is

Bernadette directs a month of Reels with agents. Maya (her Grok) writes scripts and briefs. Joan or a Cursor agent cuts in her signature style. She reviews.

Today that review is a wall of text: Notion pages, Grok threads, and files copied by hand onto an editor's computer. Chat playback stalls. To comment on a moment she scrolls away from the video, and the thread jumps to the bottom.

This app is the place she reviews and the place files land. It does not replace Maya, and it does not cut the video.

She still talks to Maya in her own AI tool. Strategy, the monthly plan, and idea claims stay there. Notion stays the sprint hub (the month's posts, keywords, and dates) because a database she can toggle is a good way to plan. This app takes over the jobs Notion and chat are bad at: reading a week of briefs, approving that week, uploading 4K from her phone, and leaving a note on a moment in the cut.

Seeing what Maya told the editing agents is a power-user extra on the cut. It is not why she opens the app.

## Who does what

| Person        | Stays where                                     | Uses this app for                                                              |
| ------------- | ----------------------------------------------- | ------------------------------------------------------------------------------ |
| Bernadette    | Her AI tool for strategy, the month, and claims | Review briefs, approve a week, upload from her phone, note a moment on the cut |
| Maya (Grok)   | The chat where she writes                       | `upsert_brief` and, later, review tools. She does not get a second chat here   |
| Joan / Cursor | The machine or agent that cuts                  | Fetch the original, read the brief and open notes, write the cut back          |
| Chat agents   | Grok, Claude, and the rest                      | Fetch the shadow only. They never get the raw file                             |

One combined review per Reel, done by Bernadette. The app shows the work and lets her step in. It does not become another Maya.

## Her process, and where each step lives

1. **Strategy and goals.** Month's focus, comment keywords (`BRAINER`, `BUILD`, `PLAN`, `SALES`). Each keyword leads to an offer or guide. **Her AI tool.**
2. **Plan the month.** Notion. The Brainer Agent Handoff page under the content sprint hub is the source of truth for the calendar: 30 daily posts (25 Reels, 5 carousels), each tied to a keyword. **Notion stays.**
3. **Ideas and claims.** From her real story and what is live in Brainer. Claims have to be true today. Numbers are labeled as their data, a benchmark, or a guess. **Her AI tool.**
4. **Script and brief.** Maya writes the Reel in her voice, plus a visual brief anchored to spoken phrases (what appears on screen, when) and a length target. She also writes the ManyChat DM and guide for the keyword. **Review this here.** A week of scripts as chat bubbles or long Notion pages is the tiring part.
5. **One weekly review.** She approves one week at a time, scripts and visuals together. Today that pass is inside Maya's chat. **Do this here.**
6. **Film and gather.** She films each Reel (ideally 4K) and records Brainer screen captures. Clips sit in a Google Drive folder until this upload exists. **Phone to this app.** Her AI tool cannot take the files. The agent should be able to find b-roll and other reusable footage again.
7. **Edit.** Joan or a Cursor agent cuts to the brief in her signature style: natural warm look, big white text behind her for one or two hero moments, yellow serif for the key phrase, handwritten notes, small subtitles, visible punch-ins. She reviews before posting. **Review the cut here,** like a video collaboration app: click the timeline, leave the note on that moment.
8. **Publish and deliver.** Post, and set the ManyChat comment trigger so the keyword sends the DM. **Outside.**
9. **Learn.** Sales and keyword results decide which funnel gets ad spend. **Outside.**

The bottleneck this removes: raw clips copied by hand onto the editor's computer.

## Why she uses Notion

Notion is easy for this kind of content. She can store a script, update it, and schedule by toggling a database (status, date, keyword). Both she and Maya save the brief there today. Those brief pages are acting as the UI we are about to build.

Two different Notion jobs:

| In Notion now                                     | Later                                                     |
| ------------------------------------------------- | --------------------------------------------------------- |
| Sprint hub: 30 posts, keywords, dates             | Stays. Planning the month stays there.                    |
| Per-Reel brief: script, visuals, length, ManyChat | Moves onto the Reel row. She reviews and toggles it here. |

Until the week board exists, Maya keeps saving briefs to Notion. This app does not sync Notion and does not keep a second copy of the same script. When the board is the place she reviews, Maya's save target becomes `upsert_brief`. The hub can still hold the date and keyword and point at the Reel. It should not also hold the script.

The database UI she likes is in scope later, on the same Reel row: a table she can scan, a row she can open, a status and a date she can toggle. A carousel is a row in that sprint that never gets a shadow file. Twenty-five Reels and five carousels stay one list.

## Four surfaces

Build them in the order below. Stage 1 is only the third surface's file path (upload and handoff). The other three wait.

1. **Week board.** Each post is a row: script, phrase-anchored visuals, length target, DM. Filter to a week. Approve that week in one pass. This is the Notion brief page, as a database she can toggle.
2. **Phone upload.** The Reel's takes, plus a library of b-roll and screen captures that outlive one Reel. Straight to R2.
3. **Cut review.** Player stays put. Click a moment, leave a note, the editing agent reads it on the next pass. This is the main edit screen. It is not a chat with Maya and it is not a log of her private reasoning.
4. **Agent record (power user).** What Maya and Cursor actually sent the app, on that same Reel. Optional. She can catch drifted direction there. Most reviews never open it.

## Stage 1 — the file

Ship this before the board, the player, or `upsert_brief`.

She signs in on her phone or a laptop, creates or opens a Reel, and uploads. The browser sends the bytes straight to R2. The row appears when the upload finishes. Video queues a shadow encode. Images and other non-video files are stored and marked skipped. When a video shadow is ready, an agent gets a short-lived URL from MCP, or she copies the link. She keeps the tab open until the original upload finishes. She does not keep it open for ffmpeg.

Drive is the stand-in until this works. Stage 1 does not add a Drive sync.

### Two URLs, on purpose

| File                       | Who can fetch it                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| Video shadow               | Review player, and any chat agent. Only when `proxyStatus` is `ready`.                    |
| Video original             | The editing agent only. Punch-ins and grade need the source. Chat agents do not get this. |
| Image, GIF, screen capture | The original. There is no shadow. Small files.                                            |

A failed encode keeps the original and can be retried. The task must not delete the raw key.

Copy link and `get_media_url` for a ready shadow should be a stable URL she can paste into a chat and keep using: `https://media.example.com/projects/<project>/reels/<reel>/proxy/<take-id>.mp4` once `R2_PUBLIC_URL` is a custom domain. Today those calls return a one-hour presigned GET on the raw R2 host. That signature is enough for an agent that fetches immediately. It is not enough for a chat she leaves and comes back to. A presigned URL cannot last forever; seven days is the ceiling, and that is only a stopgap. The query string also exposes the access key id, the bucket host, and the object key. Do not paste that into a chat as the product link.

The one-hour signed GET stays for the encode worker reading the original, and for `get_original_url`. Chat agents never get a durable original URL.

### Shadow

|         | Original                    | Shadow                                        |
| ------- | --------------------------- | --------------------------------------------- |
| Role    | Archive, and what Joan cuts | What she watches, and what chat agents ingest |
| Size    | Up to 5 GB                  | Under ~80 MB                                  |
| Picture | Often 4K or 1080×1920 HEVC  | 540p, 9:16                                    |
| Codec   | Often HEVC                  | H.264 + AAC, `+faststart`, yuv420p            |

Same duration as the source. No trim. Never load the whole video into the Node process. Input is a short-lived signed GET. Output is a stream or a temp file, then a multipart upload to the proxy key. If ffprobe sees HLG or Dolby Vision, tone-map the shadow to Rec.709. Idempotent per take: overwrite the proxy key on success.

A ~15 MB preview existed only because Grok's player stalled on ~110 MB files. The in-app player replaces that. Do not encode a second derivative in stage 1.

FFmpeg runs in Trigger.dev only. Until the ffmpeg build is on the task, `create-shadow` may set `failed` and store the reason. The original must already be in R2. That scaffold failure is acceptable for the upload slice and is not "shadow done."

### Phone

Same presigned multipart page, laid out for a phone. Not a native app. The tab stays in the foreground until the original is in R2, including a 1–2 GB 4K take. Lock-screen resume is out of this slice. If a real phone test fails on that, fix upload later. Do not bring Drive back as the path.

### Library

Two places a file can live:

```text
Reel            BUILD-02 — the talking-head and the files for that post
LibraryAsset    b-roll and screen captures reusable across Reels
```

A file can be both: filed on this Reel, and kept in the library. Stage 1 index is filename, type, duration, dimensions, file size, and which Reel it was filed under. Semantic search, transcripts, and auto-tags wait until upload and shadow are reliable. "Index" in stage 1 means the agent can list it and fetch it, not that the pixels are embedded.

### Projects and slugs

Three levels, like Fabric spaces:

```text
Project     inbox, october          the directory
  Reel      i-built-my-app…         one post (title + stable slug)
    Take    one uploaded file
```

- **name** — working title on the reel row.
- **slug** — path for agents and R2, minted once from the title (or `reel-1` until you name it). Renaming the title does not move files.
- **phase** — comment keyword: `brainer`, `build`, `plan`, `sales` (not the same as workflow status).
- **step** — optional index in that phase (the old `BUILD-02` calendar code is `phase=build`, `step=2`).
- **status** — workflow: `draft`, `ready`, `approved`, `filmed`, `posted`.

First upload with no project uses **`inbox`** / "Inbox".

### Keys

```text
projects/<project-slug>/reels/<reel-slug>/raw/<take-id>.<ext>
projects/<project-slug>/reels/<reel-slug>/proxy/<take-id>.mp4
library/<asset-id>.<ext>   (later)
```

Upload limits already in `shared/uploadLimits.ts`: 5 GB per file, multipart above 100 MB, 32 MiB parts, 4 parts in flight, up to 20 files, no zip archives. CORS on the bucket must allow the browser origin, `PUT`, and expose `ETag`.

### Stage 1 data

The Reel is a content row, not only a folder of files. Stage 1 does not show the database. The columns exist so the board and the brief land on the same id.

```text
StudioProject
  id, userId, slug, name

StudioReel
  projectId
  slug, name
  phase, step
  status               draft | ready | approved | filmed | posted
  scheduledFor
  script, lengthTargetSeconds, visuals, manyChat   (brief; upsert_brief later)

Take
  studioReelId
  filename, mediaType, sizeBytes
  originalR2Key, proxyR2Key
  proxyStatus          pending | uploading | processing | ready | failed | skipped
  durationSeconds, width, height, encodeError

LibraryAsset, AgentCall   (later slices)
```

`duration` is filled by ffprobe during the shadow task. The later timeline needs a length.

`upsert_brief` is not part of the stage 1 UI. The slug on `Reel` is. Upload and a later brief must share it.

Order does not matter once both exist:

- The content agent calls `upsert_brief` first. Upload finds the reel by `project` + `slug` and attaches the take.
- You upload first. A later `upsert_brief` on the same slug fills the brief and does not move the file.

### Stage 1 API

tRPC (`studio.*`), for the browser:

- `listProjects`, `createProject`, `listReels`, `createReel` (defaults to `inbox`)
- `beginRawUpload`, `presignRawUploadPart`, `completeRawUpload`, `abortRawUpload`
- `getMediaUrl` — shadow for a ready video, original for a skipped image, nothing while a video is `pending`, `uploading`, `processing`, or `failed`
- `retryShadow`

MCP, same services. Until per-agent credentials exist, tools use `STUDIO_OWNER_USER_ID`:

- `list_projects`
- `list_reels` — `{ project, phase? }`
- `list_takes` — `{ project, reel }`
- `get_media_url` — shadow or image original
- `get_original_url` — editing agent only

`AgentCall` logging comes in a later slice.

`completeRawUpload` starts `create-shadow` for video and sets `skipped` for everything else.

Realtime: Supabase Broadcast on the Reel. The row updates `proxyStatus` without a reload. Topics and the event name can replace today's `reels:{id}` / `ReelRunUpdated`. Do not poll.

### Stage 1 is done when

1. She signs in, creates a Reel, and uploads from the Reel page. A phone-sized layout can do the same upload.
2. The original is in R2 under `projects/<project>/reels/<reel-slug>/raw/…`.
3. The take appears without reloading the app.
4. A non-video file shows skipped. A video queues `create-shadow`.
5. An agent can `list_takes` and `get_media_url` for a ready shadow. A chat agent cannot fetch the original.
6. Each of those MCP calls is an `AgentCall` row.

### Shadow is done when

1. A real HEVC original from her phone lands only under `raw/`.
2. `create-shadow` writes `proxy/` as H.264, under ~80 MB, same duration, playable.
3. The copy-link works in the tool Joan uses.
4. No full video is buffered in the Nuxt or Trigger Node process.
5. Trigger usage for that take is visible (time, machine).

## Briefs — `upsert_brief`

Maya writes in her own chat, then calls the tool. The week board reads the row. The app does not parse a Grok thread and does not import the Notion brief page.

```text
upsert_brief({
  slug,                    // BUILD-02, create or update
  keyword,                 // BUILD
  scheduledFor,
  script,
  lengthTargetSeconds,
  visuals: [               // spoken phrases, not timestamps
    { phrase, whatAppears }
  ],
  manyChat: { keyword, dm, link }
})
```

Calling it again replaces the brief and leaves files alone. Phrase anchors stay phrases. She films after the brief, so "when she says BUILD" is not a timecode yet. Timecodes appear on the cut, when she clicks the timeline.

Any agent with a credential may call it. Bernadette does not call it from the browser. She reads the row and toggles status. The credential is `who` on the log.

`upsert_brief` does not return a file URL. `get_media_url` does not write a script. `get_original_url` does neither.

This ships with the week board, after stage 1. Notion remains the brief UI until that board is what she uses.

## Week board — later

Same `Reel` table. A view of the sprint: date, keyword, status, title. Open a row for the script, the visuals, the length, and the DM. She changes the date and toggles status. Filter to seven days and approve the week in one pass. That approval is the record the editing agent reads.

Status values can grow. Start from `draft | ready | approved | filmed | posted`.

## Cut review — later

When a version of the cut exists:

- The player loads the shadow and does not scroll away.
- A click on the timeline stores `take` or `version`, the playhead time, and her text.
- The editing agent reads open notes on the next pass.
- Clicking a note seeks the player.

Version A and version B, when Joan sends them back, play on that same playhead. They are uploaded cuts, not a composition this app renders.

Signature style stays a written spec the cutting agent already follows. It is not an in-app theme engine in the first cut-review slice.

## Agent record — later, optional

The app stores every MCP call: who, when, which Reel, the tool, the payload, the result, and a plain-language reason on anything that directs an edit. Bernadette sees what the agents received, not Maya's summary of it, and not Maya's private reasoning.

Tools that show up on that timeline once a cut exists:

| Tool                                 | Who                | What it records                    |
| ------------------------------------ | ------------------ | ---------------------------------- |
| `get_media_url` / `get_original_url` | Maya or Cursor     | fetched which file                 |
| `upsert_brief`                       | Maya               | the brief that was saved           |
| `add_note` / `submit_review`         | Maya or Bernadette | notes, timestamps, required reason |
| `set_edit_list`                      | Maya or Cursor     | the instruction for the next cut   |
| `request_render` and its result      | Cursor             | what changed, new version          |
| `reject_cut`                         | Maya or Bernadette | which version, reason              |

Her correction is a row she wrote, which Cursor reads with the other open notes. Do not build a gate that holds Maya's notes until Bernadette approves them unless she asks for one. Default is: she sees the cut, leaves timeline notes, and the next pass uses those notes.

## Stack

| Layer          | Choice                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------- |
| App            | Nuxt 4, Vue 3, TypeScript                                                                 |
| UI             | Nuxt UI 4 + Tailwind v4. Use Nuxt UI components in pages; no wrapper component layer yet. |
| API            | tRPC. Business logic in `server/services/`.                                               |
| Data           | Prisma + Supabase Postgres                                                                |
| Auth           | Supabase Auth (magic link + Google). Do not add Better Auth.                              |
| Realtime       | Supabase Broadcast, private topics, publish from `server/lib/broadcast.ts`                |
| Files          | Cloudflare R2. Browser uploads with presigned multipart. Bytes do not pass through Nitro. |
| Work           | Trigger.dev. `create-shadow` replaces the edit-loop tasks.                                |
| Probe / encode | ffprobe and ffmpeg inside the Trigger task                                                |
| Agents         | MCP in `server/mcp/`. Tools call the same services as tRPC.                               |
| Host           | Railway for Nuxt. Railway does not run ffmpeg.                                            |

Nuxt handles humans. Trigger.dev handles work. Supabase handles state. R2 handles bytes. MCP handles agents.

Do not add Laravel, a second API, Neon, Redis, a second queue, or a second media store.

## What stays in this repo

- Supabase Auth, `User`, `ensureAppUser`, login and callback, account and settings.
- Direct-to-R2 upload: `server/services/uploads/mediaUploadService.ts`, `server/trpc/routers/uploads.ts`, `app/lib/directUpload.ts`, `shared/uploadLimits.ts`. Point keys at `reels/<slug>/raw/…`.
- Signed reads, restricted by the rules in "Two URLs" above.
- Trigger's task shape. New body: `create-shadow`.
- `broadcast.ts`, `useReelChannel`, `useAppRealtime`, retargeted at take status.
- MCP toolkit. Stage 1 tools are list and fetch. `upsert_brief` comes with the board.
- App shell: sidebar, headers, auth forms. Nav becomes the sprint and the Reel, not the old editor.

`probeSourceClip` downloads the whole object into memory. Do not use it on a 2 GB take. Probe and encode from a signed GET.

## What goes

The edit loop. Remove it once stage 1 no longer reads it. Do not revive it as the cutter.

- Composition JSON, Remotion (`app/remotion/`), the editor page, player, timeline-as-NLE, pins as edit operations, taste log.
- `generate-first-pass`, `revise-from-pins`, `render-reel-version`, `reel-chat-agent`, ingest and transcribe tasks.
- Signature books as something this app executes. The written style stays with the cutting agent.
- VidIQ, in-app caption editing, the image-bank `Asset` model (`excludedFromBank`). The new library is footage she reuses, not a b-roll bank the compositor picks from.
- Approving a baked MP4 inside this app. She reviews a cut Joan rendered. Publish stays outside.

Timestamp notes come back later, attached to a cut and a playhead, not to a Remotion composition.

## Explicitly out

- Replacing Maya or giving Bernadette a second chat with her.
- Parsing Grok threads or two-way syncing Notion briefs.
- In-app cutting, captions, transcription, semantic search, storyboards.
- ManyChat setup, posting, and results tracking.
- Mezzanine, CDN, auto-delete, Drive import.
- A hold-for-approval gate on Maya's agent notes, unless she asks.
- Native iOS, lock-screen upload, and a desktop encoder.

## Build order

1. **File.** `Reel`, `Take`, `LibraryAsset`, `AgentCall`. Phone and desktop upload to R2. Shadow task. `get_media_url` and editing-agent `get_original_url`. Calls logged.
2. **Brief and week board.** `upsert_brief`. Table of the sprint. She toggles status and date. One weekly approve. Notion briefs stop when she actually reviews here.
3. **Cut review.** Shadow in a player that does not scroll. Click the timeline. Notes the editing agent can read.
4. **Agent record.** The call log, on that Reel, for when she wants it.
