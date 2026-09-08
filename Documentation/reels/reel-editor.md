# Reel Editor — what the code must do

**Design:** `Reel Editor - Project.dc.html`
**Code:** `AgentVideo` — Nuxt 4 · Vue 3 · Vuetify 4 · Tailwind v4 · tRPC · Pinia Colada · Prisma (hosted Postgres) · Trigger.dev · Supabase Realtime Broadcast
**Companion docs:** `Documentation/locked-product.md`, `Documentation/agentic-composition-flow.md`, `Documentation/hypeness-mvp-lock.md`, `AGENTS.md`
**Date:** 2026-09-08

---

## 1. The design in one paragraph

One screen. A **stack of versions** you can spread into the clips that made them, a **beat rail**
that accumulates every decision with a reason and a timestamp, and a **take editor** that opens
in place when you tap a clip. Versions only ever come from runs. Nothing is overwritten —
every cut stays watchable and restorable. The wait _is_ the editor: the dialog closes straight
into shimmering clip slots, and the canvas fills in as each clip resolves.

Six surfaces the code has to serve:

| #   | Surface       | Design behaviour                                                                                                                                |
| --- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Version stack | Stacked cards; click to spread into clips. Receipt per version ("Kept 5 of 8 · took out 1:41 of dead air"). Restore an older cut → new version. |
| 2   | Ingest strip  | N slots appear instantly. Per clip: shimmer → upload bar → "Listening" → poster + name + duration + first transcript line.                      |
| 3   | Beat rail     | Append-only thread. Agent beats and her asks interleaved, real clock times, one spinner on the in-flight cut.                                   |
| 4   | Take editor   | Opens in place. Trim window, spoken words, on-screen words, "why I left this out", Ask, focus toggle.                                           |
| 5   | Add clips     | Same ingest. Existing versions untouched. Agent offers; a run works them in.                                                                    |
| 6   | Header        | "11 clips in · 3 cuts", phase pill, SignatureBook picker.                                                                                       |

---

## 2. What already exists — do not rebuild

| Concern                               | Where                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Direct upload + slot allocation       | `server/services/uploads/`, `server/api/uploads/`, `shared/uploadLimits.ts`                      |
| Background upload after navigation    | `app/stores/backgroundReelUpload.ts`                                                             |
| Local poster before upload lands      | `app/stores/localSourcePreview.ts`                                                               |
| Reel CRUD, first pass, revision batch | `server/services/reels/reelService.ts`, `server/trpc/routers/reels.ts`                           |
| Run lifecycle                         | `Run` model, `RunKind` / `RunStatus` / `RunPhase`                                                |
| Versions + composition + ops          | `Version.composition`, `server/services/reels/composition/*`                                     |
| Pin → composition patch               | `composition/pinMapper.ts`, `applyMappedPinRevision.ts`                                          |
| Caption revision                      | `addCaptionRevision.ts`                                                                          |
| Speech revision                       | `applySpeechRevision.ts`, `speechFromTranscription.ts`                                           |
| Transcription                         | `trigger/transcribeReelTask.ts`, `services/ai/groqWhisper`                                       |
| First pass agent                      | `trigger/generateFirstPassTask.ts`, `services/ai/firstPassAgent`                                 |
| Render + poster                       | `trigger/renderReelVersionTask.ts`, `ensureVersionPosterTask.ts`, `services/reels/reelPoster.ts` |
| Chat agent with tools                 | `trigger/reelChatAgent.ts` (Anthropic + `streamText` + `inspectReel` / caption / pin tools)      |
| Chat storage                          | `Conversation`, `ConversationMessage`                                                            |
| Realtime publish                      | `server/lib/broadcast.ts` — `reels:{id}` + `users:{id}`, service-role REST                       |
| Realtime subscribe                    | `app/composables/useReelChannel.ts`, `useAppRealtime.ts`                                         |
| Reel detail page + player             | `app/pages/(app)/reels/[reelId].vue`, `components/reels/ReelPlayerStage.vue`, `app/remotion/`    |
| Timeline derivation                   | `app/composables/useReelTimeline.ts`                                                             |

Upload, runs, composition, rendering and the chat agent are all real. **The work is per-clip
state, per-clip broadcast, beats as records, and per-version clip membership.**

---

## 3. The five gaps

### 3.1 `SourceClip` has no ingest state

```prisma
model SourceClip {
  durationSeconds Float?   // null until probed
  transcript      String?  // null until read
  // …no way to say uploading / reading / read / failed
}
```

The design drives one card without touching its neighbours. That needs per-clip state and a
per-clip broadcast. Right now the only signal is `Run.headline` being rewritten to
`"3 of 8 · IMG_4021.mov"`, which can only render a single status line.

### 3.2 The rail is a mutable string

`transcribeProgress.updateTranscribeRun()` and `generateFirstPassTask.advanceRun()` both
overwrite `Run.headline`. The design needs an **append-only** list, one entry per clip, each
with a reason and a fixed timestamp.

`ConversationMessage` exists but is the wrong shape for machine beats: no `sourceClipId` /
`versionId`, no stable identity to update, and every row is chat turn content. The rail shows
both, so store them separately and merge at read time (§4.2).

> **This table is the product.** The receipt is what competitors don't keep. Treat it as
> production data from the first migration — `occurredAt` set once, no destructive rewrites.

### 3.3 Transcription is serial

`transcribeReelTask.ts:103` — `for (const [index, clip] of clips.entries())` inside one task.
So: beats can't land independently, one slow clip blocks every later card, and a throw
mid-loop silences the rest. Needs fan-out (§4.4).

Also delete `generateFirstPassTask.pause()` — a 400 ms sleep padding fake progress. Once beats
are real it is actively harmful.

### 3.4 `inCut` / `rejectReason` are on the wrong model

Both live on `SourceClip`, so they are **global to the reel**. But a clip is in v2 and out of
v3 — that is the entire versioning story, and the take editor's "why I left this out" is
per-version.

Membership is _already_ in `Version.composition.picture[]`, each item carrying its
`sourceClipId`.

> **Decision required.** Recommended: derive "in the cut" from the composition, add
> `VersionClipNote` for the per-version reason, drop `SourceClip.inCut` and `rejectReason`.
> The alternative — a `VersionClip` pivot — duplicates state composition already owns and will
> drift. Settle before Stage 3 writes notes; the note table's shape follows from it.

### 3.5 No path to add clips to an existing reel

`reels.createFromUpload` is the only entry for sources. The design's **Add clips** — same
ingest, versions untouched, agent offers to work them in — has no procedure, no `RunKind`, and
no way to grow a version's clip set.

---

## 4. Backend

### 4.1 Prisma — schema additions

`prisma/schema/reel.prisma`:

```prisma
enum SourceClipIngestState {
  queued      // slot allocated, no bytes
  uploading   // bytes in flight
  stored      // in storage, not yet read
  reading     // probe + transcribe running
  read        // transcript + duration + poster available
  failed
}

enum RunEventKind {
  clips_received   // "Got your 8 clips"
  clip_read        // "Take 1 — read" + why
  all_read         // "All 8 read"
  version_cut      // "First pass, everything in order"
  user_ask
  agent_reply
}

enum RunKind {
  initial_generate
  revision
  add_sources      // NEW
}

enum RunPhase {
  ingest
  reading          // NEW — between ingest and resolve_signature
  resolve_signature
  generate_clips
  compose
  attach_version
}

model SourceClip {
  // …existing
  ingestState   SourceClipIngestState @default(queued) @map("ingest_state")
  ingestError   String?               @map("ingest_error")
  posterKey     String?               @map("poster_key")      // first-frame still for the card
  bytesReceived BigInt                @default(0) @map("bytes_received")
  readAt        DateTime?             @map("read_at")

  @@index([reelId, ingestState])
}

model RunEvent {
  id           String        @id @default(cuid())
  runId        String        @map("run_id")
  reelId       String        @map("reel_id")   // rail reads by reel, not run
  sourceClipId String?       @map("source_clip_id")
  versionId    String?       @map("version_id")
  kind         RunEventKind
  body         String                           // "Take 1 — read"
  why          String?                          // "Says the same line as Take 2, and runs longer"
  author       String                           // 'agent' | 'user'
  pending      Boolean       @default(false)    // at most one true per reel
  occurredAt   DateTime      @default(now()) @map("occurred_at")

  run        Run         @relation(fields: [runId], references: [id], onDelete: Cascade)
  reel       Reel        @relation(fields: [reelId], references: [id], onDelete: Cascade)
  sourceClip SourceClip? @relation(fields: [sourceClipId], references: [id], onDelete: SetNull)
  version    Version?    @relation(fields: [versionId], references: [id], onDelete: SetNull)

  @@index([reelId, occurredAt])
  @@map("run_events")
}

model VersionClipNote {
  versionId    String @map("version_id")
  sourceClipId String @map("source_clip_id")
  reason       String                        // why this clip is not in this version

  version    Version    @relation(fields: [versionId], references: [id], onDelete: Cascade)
  sourceClip SourceClip @relation(fields: [sourceClipId], references: [id], onDelete: Cascade)

  @@id([versionId, sourceClipId])
  @@map("version_clip_notes")
}
```

Migrations via `pnpm db:migrate`. Dropping `inCut` / `rejectReason` is a **separate, later**
migration — after §3.4 is settled and readers are off them.

### 4.2 One writer for beats

`server/services/reels/runEvents.ts` — the only module that writes `RunEvent`, so `pending`
stays single-valued:

```ts
export async function recordRunEvent(input: {
  runId: string;
  reelId: string;
  userId: string;
  kind: RunEventKind;
  body: string;
  why?: string | null;
  author?: "agent" | "user";
  sourceClipId?: string;
  versionId?: string;
  pending?: boolean;
}): Promise<RunEvent>; // clears any existing pending, inserts, broadcasts

export async function backfillClipReason(
  reelId: string,
  sourceClipId: string,
  why: string,
): Promise<void>; // updates the existing clip_read row, rebroadcasts same id

export async function settlePending(reelId: string): Promise<void>;

export async function loadRail(reelId: string): Promise<RailEntry[]>;
// RunEvent rows + ConversationMessage rows, merged, sorted by time — the rail is one thread
```

`loadRail` is where the merge lives. Beats come from `RunEvent`, her typed asks and the agent's
prose replies come from `ConversationMessage` (already written by `reelChatAgent`). One sorted
list out; the component never knows there are two tables.

### 4.3 Realtime — two new events

Follow the existing pattern in `server/lib/broadcast.ts` (service-role REST, private topics).
Per `AGENTS.md`, Trigger realtime is for run UI only — reel and clip events go through
`broadcast.ts`.

```ts
export type SourceClipUpdatedPayload = {
  reelId: string;
  clipId: string;
  sort: number;
  ingestState: string;
  name: string; // originalFilename, cleaned for display
  durationSeconds: number | null;
  transcript: string | null;
  posterUrl: string | null;
  bytesReceived: number;
  sizeBytes: number;
  error: string | null;
  updatedAt: string;
};

export type RunEventRecordedPayload = {
  reelId: string;
  runId: string;
  eventId: string;
  kind: string;
  body: string;
  why: string | null;
  author: string;
  pending: boolean;
  clipId: string | null;
  versionId: string | null;
  occurredAt: string; // ISO — the rail's clock, never "now"
};

export async function broadcastSourceClipUpdated(userId, reelId, payload);
export async function broadcastRunEventRecorded(userId, reelId, payload);
```

**Rule:** one broadcast per clip transition, one per beat. Never re-broadcast the whole reel to
move one card — that is what makes the reveal feel per-clip instead of steppy.

Extend `useReelChannel.ts` with both event names and their payload types in
`app/types/realtime.ts`.

### 4.4 Trigger tasks — fan out, then converge

```
server/trigger/ingestSourceClipTask.ts     NEW — one clip
server/trigger/startIngestTask.ts          NEW — fan-out + convergence
server/trigger/offerNewSourcesTask.ts      NEW — the "say the word" beat
server/trigger/transcribeReelTask.ts       reduced to a batch dispatcher
server/trigger/generateFirstPassTask.ts    pause() deleted; emits clip_notes
```

`ingestSourceClipTask` per clip:

1. mark `reading`, broadcast
2. probe duration / dimensions / silence
3. extract first-frame poster → `posterKey` → **broadcast** (card gets its image here)
4. if talking-head and audible → Groq Whisper → `transcript`
5. mark `read`, `readAt`, broadcast
6. `recordRunEvent({ kind: 'clip_read', … })` with the cheap reason (§4.5)

On throw: mark `failed` with a plain-language `ingestError`, **still record the beat**, return
ok. A failed clip must not stop the batch — the card stays visible with its reason and the
agent cuts around it.

`startIngestTask` uses `batch.triggerAndWait` over the clips, then:

- `RunKind.initial_generate` → `generate-first-pass`
- `RunKind.add_sources` → `offer-new-sources`

Both after an `all_read` beat. Idempotency keys per clip: `ingest:{reelId}:{clipId}:{runId}`.

### 4.5 Where the reason comes from

The per-clip reason is the most product-defining string in the flow. It is **not** a second LLM
call per clip.

- **Cheap and deterministic**, emitted during ingest, no model: "No words in this one — it is a
  look" (silent), "Runs long at 0:41" (duration vs the book's target), "Could not read this
  one" (failed).
- **Comparative**, needs every transcript: "Says the same line as Take 2, and runs longer".
  These _cannot_ exist per clip — they are relative.

So `ingestSourceClipTask` emits the cheap beat immediately, and `generateFirstPassTask` — which
already holds every transcript and the resolved book — emits comparative reasons as it decides
and **backfills `why` onto the beats already on screen**, by clip id. That is why
`RunEvent.why` is nullable, why the row carries `sourceClipId`, and why the client upserts by
`eventId`.

One extra field on the existing `firstPassAgent` structured output — no extra model spend:

```ts
clipNotes: z.array(
  z.object({
    sourceClipId: z.string(),
    verdict: z.enum(["keep", "drop"]),
    why: z.string(),
  }),
);
```

`verdict: 'drop'` writes `VersionClipNote`; `why` backfills the beat. It must tolerate missing
transcripts and say so plainly rather than inventing a reason.

### 4.6 tRPC — router changes

`server/trpc/routers/reels.ts`:

```ts
addSources: protectedProcedure; // NEW — slots + startIngest(RunKind.add_sources)
rail: protectedProcedure; // NEW — loadRail(reelId), hydrates the thread
applyTake: protectedProcedure; // NEW (Stage 5) — trim + words → composition patch → Version
restore: protectedProcedure; // exists for soft-delete; needs a version-restore sibling
```

`serializeReelDetail()` in `reelService.ts` gains, per clip: `ingestState`, `posterUrl`,
`bytesReceived`, `ingestError`; and at reel level: `rail` (hydrated) and `pendingSourceCount`.

**The rail must arrive hydrated on first paint.** If it only arrives over the socket, a reload
mid-ingest shows an empty rail — the one thing that would make the agent look broken.

---

## 5. Frontend

### 5.1 Store — the single source of ingest truth

`app/stores/reelIngest.ts` (Pinia, alongside `agentStage` / `reelAsk`):

```ts
clips: Map<clipId, ClipCard>   // seeded from the query, patched by socket
rail: RailEntry[]              // append-only, sorted by occurredAt
readCount / totalCount         // drives "Read 3 of 8"
stage: 'reading' | 'deciding' | 'idle'

hydrate(detail)                // from useReel()
applyClip(payload)             // SourceClipUpdated
applyRail(payload)             // RunEventRecorded — upsert by eventId
seedOptimistic(files)          // N cards from the picker, before any HTTP
failOptimistic(reason)         // if the create call fails
```

`applyRail` **upserts by `eventId`**, never appends blindly — that is what lets the first-pass
task backfill a reason onto a beat already on screen.

`seedOptimistic` is what makes the reveal feel instant: the dialog knows the file count and
names, so it seeds cards _before_ the create mutation returns. Paired with the existing
`localSourcePreview` store for the poster, no card is ever empty.

### 5.2 Realtime + fallback

Extend `useReelChannel.ts` with `SourceClipUpdated` and `RunEventRecorded`; route both into
`reelIngest`. Keep `ReelRunUpdated` for the phase pill only — it should no longer drive rail
text.

`useReelsRefresh` already exists: poll the detail query every 3s while
`stage !== 'idle'` and the channel is not subscribed. Build this in Stage 2, not after —
anything that only works with a live socket will look broken on the first demo laptop without
one.

### 5.3 Components

`app/components/reels/`:

| Component                   | Role                                                                                                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ingest/IngestStrip.vue`    | Row of N cards. Header: title, "Read 3 of 8", and a spinner + "Working out which takes carry the reel" while deciding.                               |
| `ingest/IngestClipCard.vue` | One card, owns its own state. Shimmer → upload bar → "Listening" → poster + name + duration + first transcript line. No parent re-render to advance. |
| `editor/VersionStack.vue`   | Stack ↔ spread. Must render with zero versions (first run) and with a version whose clip set just grew.                                              |
| `editor/TakeEditor.vue`     | In-place panel: trim window, spoken words, on-screen words, why-it-was-left-out, Ask, focus toggle.                                                  |
| `editor/ReelRail.vue`       | Replaces headline-driven status. Renders `rail` with real timestamps; `pending` drives the one spinner.                                              |

Shimmer, upload bar and "Listening" are three visually distinct states on purpose. The
difference between "your bytes are moving" and "the agent is working" is the difference between
a progress bar and a product.

### 5.4 Copy and visual system

Every string goes through `UI Copy Rules.md`. No _ingest_, _transcribe_, _probe_, _compose_,
_render_, _task_, _queue_, _agent_ in anything she reads — those names in this document are
internal only. Name the outcome, not the operation. The product speaks as "I", she is "you".

Visuals come from the design system already in the prototype: Inter 400/500/600 (no 700),
JetBrains Mono for times and durations, 13px base at `letter-spacing:-0.01em`, primary
`#5b50e8`, borders `#ededf1` / `#d9d9e0`, muted fill `#f2f2f5`, radii 6/8/10/12/16, 32px
controls (28px small). Read the tokens out of the design system's stylesheet rather than
hardcoding a second copy of the palette.

---

## 6. Stages

Each stage is shippable and independently demoable.

### Stage 0 — Model and contract, no UI change

- Migrations from §4.1 (not the `inCut` drop); `SourceClipIngestState`, `RunEventKind`,
  `RunKind.add_sources`, `RunPhase.reading`.
- `runEvents.ts` service; `broadcastSourceClipUpdated` / `broadcastRunEventRecorded`; payload
  types in `app/types/realtime.ts`.
- `serializeReelDetail` ships `ingestState` and `rail`.
- Vitest: a clip transition broadcasts exactly once; `recordRunEvent` never leaves two rows
  pending; `loadRail` merges and sorts correctly.

**Done when** a script can walk a clip through all six states and each transition appears on the
wire once.

### Stage 1 — Fan out ingest

- Probe + first-frame poster in `services/media/`.
- `ingestSourceClipTask`, `startIngestTask`; `transcribeReelTask` reduced to a dispatcher.
- Cheap deterministic beats only.
- Delete `generateFirstPassTask.pause()`.

**Done when** eight clips resolve independently and out of order, and a deliberately corrupt
file fails alone without stopping the rest or blocking the first pass.

### Stage 2 — The reveal

- `reelIngest` store; realtime wiring; poll fallback.
- `IngestStrip` + `IngestClipCard`; `seedOptimistic` from the add-video dialog.
- Dialog closes on submit and navigates immediately — **no waiting on the create mutation**.
- `VersionStack` renders empty; v1 slides in when it lands.

**Done when** the prototype's first run is reproduced against the real backend, and a reload
mid-ingest resumes with correct per-card state and a populated rail.

### Stage 3 — Beats with reasons

- `firstPassAgent` output gains `clipNotes[]`.
- `generateFirstPassTask` writes `VersionClipNote` and backfills `why` by clip id.
- `ReelRail` renders the merged thread with real timestamps; retire `Run.headline` as a rail
  source (keep it for the library card's one-line status — it reads well there).

**Done when** each card's beat carries a comparative reason, and the take editor shows the same
reason under "why I left this out".

### Stage 4 — Adding clips

- `reels.addSources`; `RunKind.add_sources`; `offerNewSourcesTask`.
- The offer records a beat instead of auto-cutting — **versions only come from runs**.
- `reelChatAgent` gains a `workInNewSources` tool that reads the clip ids **stashed on the
  run**, not inferred from array position. (The prototype bug worth not repeating: inferring
  "the new ones" from list length silently re-adds the previous batch.)

**Done when** clips can be added twice, no duplicate cards appear, and each batch can be worked
in independently.

### Stage 5 — Take-level edits

- `TakeEditor` holds queued edits locally (trim window, spoken words, on-screen words).
- **Apply** → `reels.applyTake` → one composition patch via `composition/ops.ts` → new Version →
  a Run. Reuse `addCaptionRevision` for words; trim and on-screen text need new ops.
- Derive "in the cut" from `composition.picture[]`; **then** drop `SourceClip.inCut` /
  `rejectReason`.

**Done when** a trim and a caption change produce one new version with a receipt, and the
previous version is still watchable and restorable.

---

## 7. Risks

**The rail is production data.** Once `RunEvent` exists it is the audit trail users point at
when they disagree with a cut. Same care as versions: `occurredAt` written once, no rewrites,
no cascade surprises.

**Realtime is optional in dev; the reveal is not.** `broadcast.ts` already degrades silently
when the service-role key is missing (`isBroadcastConfigured()` returns false and it
`console.warn`s). That means a misconfigured env produces a _silently frozen_ strip. The poll
fallback is what keeps that honest — Stage 2, not later.

**Optimistic cards can outlive their upload.** If the create mutation fails after
`seedOptimistic`, the store must fail those cards in place — plain error, retry available — not
drop them and leave a shorter strip.

**One decision is open:** §3.4, membership derived from composition vs a `VersionClip` pivot.
Stage 5 assumes derived. Settle it before Stage 3 writes notes.
