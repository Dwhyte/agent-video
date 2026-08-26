# Reel Editor v2 — backend & services plan

**Date:** 2026-08-26
**For:** Darren / Cursor, in `/Users/manchild/code/NodeApps/AgentVideo`
**Reads with:** [locked-product.md](../../AgentVideo/Documentation/locked-product.md), [stack.md](../../AgentVideo/Documentation/stack.md)
**Design:** `Reel Editor v2.dc.html`, `Reel List.dc.html`, `House Book.dc.html`

---

## 0. The one finding

`generateFirstPassTask` writes `mediaKey: reel.rawFootageKey`. Every Version points at the raw upload. `vidiqRefs` is an opaque Json bag. **Nothing in the database says what plays.**

So: the cut list has no rows, the transcript has no sentences, captions have no coordinates, and "v3 · 14 changes" has nothing to count. Editor v2 is not a UI problem. It is one missing artifact.

**Everything below hangs off that artifact: the Composition.**

---

## 1. What exists today

| Piece                               | State                           | Editor v2 needs                                                              |
| ----------------------------------- | ------------------------------- | ---------------------------------------------------------------------------- |
| `Reel`, `Project`, `SourceClip`     | Good                            | `SourceClip` already has `inCut` + `rejectReason` — unused, now load-bearing |
| `Run` (kind/status/phase/headline)  | Good spine                      | Two more kinds, real phases, per-beat detail                                 |
| `Version` (`mediaKey`, `vidiqRefs`) | **Hollow**                      | Owns a Composition; `mediaKey` becomes the _bake output_, nullable           |
| `Pin` + `TasteLogEntry`             | Modelled, half-wired            | Pins keep working; they queue Judge                                          |
| Soketi `ReelRunUpdated`             | Working, one flat event         | Needs beat granularity + composition patches                                 |
| `firstPassAgent.ts`                 | Stub, returns a string          | Becomes the Judge: returns a Composition                                     |
| `mapPinToTool.ts` (VidIQ)           | Wrong backend per locked doc    | Delete path; replaced by Execute + Bake                                      |
| Transcript                          | `SourceClip.transcript String?` | Sentence-level segments — a bin row _is_ a group of sentences                |
| Captions / layers / geometry        | **Nothing**                     | Composition tracks                                                           |
| Publish                             | **Nothing**                     | `Post` model, later beat                                                     |
| Credits                             | **Nothing**                     | `Run.creditCost` only. No dashboard.                                         |

---

## 2. The Composition

One JSON document. The agent writes it. The engine renders it. The user nudges it. Same document, three readers — this is the whole architecture.

```jsonc
{
  "schema": 1,
  "fps": 30,
  "size": { "w": 1080, "h": 1920 },
  "duration": 27.4,
  "tracks": {
    "picture": [...],   // ordered, gapless — this IS the cut
    "caption": [...],   // time-ranged text
    "overlay": [...],   // stills, b-roll PIP, logo
    "audio":   [...]    // music bed + ducking
  }
}
```

**picture item** — one bin row:

```jsonc
{
  "id": "seg_a1",
  "sourceClipId": "clip_7",
  "in": 12.4,
  "out": 18.1, // source time
  "start": 0.0, // timeline time (derived; gapless)
  "transform": { "scale": 1.12, "x": 0, "y": -40 },
  "transitionIn": { "kind": "cut" },
  "why": "strongest open, lands the hook",
}
```

**caption item:**

```jsonc
{
  "id": "cap_3",
  "text": "nobody tells you this",
  "start": 0.2,
  "end": 1.9,
  "style": "house.hook", // from the House Book
  "box": { "x": 0.5, "y": 0.18, "w": 0.82, "anchor": "center" },
  "overrides": { "color": "#ffffff" },
  "sourceSentenceId": "sent_119",
  "locked": ["box", "overrides.color"],
}
```

### `locked` is the mechanism, not a detail

Locked product: _"Position, size, font, color, clip transform → **always reapply.** Your caption placement carried over."_

That promise needs an implementation. It is this: **a free geometry edit writes the value AND appends its dotted path to `locked`.** A Judge run may rewrite anything _except_ paths in `locked`. That is the entire rule, enforced in one merge function, and it is why the promise is keepable instead of aspirational.

- Normalised coordinates (`0–1`), not px — one composition renders at preview scale and at 1080×1920 with no math drift.
- `why` on every picture item, and `rejectReason` on every excluded `SourceClip`. Silent reject reads as sloppy; the schema makes it non-optional.

### Schema additions

```prisma
model Version {
  // mediaKey: String  ->  String?      // null until baked
  composition     Json                  // the document above
  changeSummary   Json    @default("{}")// { added: 2, removed: 1, reordered: 3, captions: 8 }
  renderStale     Boolean @default(true)
  renderedAt      DateTime?
  coverFrameMs    Int?
}

model TranscriptSegment {
  id           String @id @default(cuid())
  sourceClipId String @map("source_clip_id")
  index        Int
  text         String
  startSeconds Float  @map("start_seconds")
  endSeconds   Float  @map("end_seconds")
  words        Json?                    // word timings, for later transcript trim
  sourceClip   SourceClip @relation(fields: [sourceClipId], references: [id], onDelete: Cascade)
  @@index([sourceClipId, index])
  @@map("transcript_segments")
}

enum RunKind { initial_generate  revision  judge  execute  bake }

model Run {
  creditCost  Int    @default(0)
  beats       Json   @default("[]")     // append-only; rail replay on reconnect
  planChips   Json   @default("[]")     // Execute: the asked-for list, for the diff
  failReason  String?
  failedStage String?
}
```

`initial_generate` = a Judge with no `versionBefore`. Keep the old kinds for migration, stop writing them.

---

## 3. Three verbs, not two

Locked doc names Judge and Execute. The Composition adds a third that costs nothing to the user and must not be confused with either.

|         | **Judge**                                 | **Execute**                      | **Bake**                     |
| ------- | ----------------------------------------- | -------------------------------- | ---------------------------- |
| Input   | sources + transcript + house book + notes | current composition + plan chips | a composition                |
| LLM     | **yes**                                   | **never**                        | never                        |
| Output  | new Version (new composition)             | new Version (deterministic edit) | mp4 → `mediaKey`             |
| Meter   | credits                                   | credits, cheaper                 | **nothing**                  |
| Trigger | Run signature / Run / Ask                 | Apply cut list                   | publish, or idle after edits |

**Execute has no LLM in its call graph.** That is the guarantee — not a policy, a code fact: `executeService.ts` imports no AI module. If a chip can't be applied as a pure function it isn't a chip, it's a note, and a note is a Judge.

**Free geometry saves are neither.** They PATCH the current version's composition in place — no new Version, no run, no credit — and set `renderStale = true`. Preview is our own DOM, so it stays truthful; only the mp4 goes stale, and Bake is on us.

---

## 4. Services to write

```
server/services/composition/
  compositionSchema.ts     zod + TS types. Single source of truth. Server + client import it.
  compositionLayout.ts     PURE: item -> {x,y,w,h,ms}. Preview and renderer both call this. No React, no Vue.
  compositionOps.ts        PURE: take out / bring in / reorder / use other take / patch geometry.
                           Each returns a new composition. This is Execute's whole body.
  compositionDiff.ts       (a,b) -> changeSummary + per-row "asked vs landed" for the diff UI.
  mergeLocked.ts           apply Judge output without touching `locked` paths.

server/services/transcript/
  transcribeSourceClip.ts  STT HTTP -> TranscriptSegment[]. Idempotent per storageKey.

server/services/judge/
  judgeAgent.ts            replaces firstPassAgent. Tool-calling LLM, constrained output =
                           composition JSON, validated by compositionSchema before persist.
  judgePrompt.ts           house book -> system prompt. Learned + told rules, verbatim.

server/services/execute/
  executeService.ts        chips -> compositionOps -> new Version. ZERO ai imports (lint-enforced).

server/services/render/
  renderService.ts         composition -> mp4. See §6.
  coverFrame.ts            single-frame still for the publish sheet + poster grid.

server/services/publish/
  postService.ts           later beat. Model sketched in §8.
```

Delete after cutover: `services/vidiq/`, `services/ai/firstPassAgent.ts`.

`compositionOps.ts` and `compositionLayout.ts` being **pure and framework-free** is the load-bearing constraint of this whole plan. It is what lets the Vue preview, the Node Execute path, and the renderer agree without a shared framework.

---

## 5. API + realtime

### tRPC

```ts
reels.get; // + currentComposition, cutList, unused[], transcript
compositions.patch; // free geometry. { versionId, patches: JsonPatch[] } -> composition
compositions.planChips; // { versionId, chips[] } -> { verb: 'execute'|'judge', warnings[] }
compositions.execute; // -> runId          (Apply cut list)
compositions.judge; // { note?, pinIds[] } -> runId   (Run / Run signature)
compositions.bake; // -> runId          (publish, or debounced idle)
transcript.forReel;
```

`planChips` is the one-button-slot rule as an endpoint: it returns the verb the queue earned, plus the **named** pre-run warning (_"2 captions belong to clips you removed"_) — or no warning at all. The client never guesses the verb.

### Soketi

Keep `private-reels.{reelId}`. Add three events alongside `ReelRunUpdated`:

| Event                | Payload                                   | Drives                                  |
| -------------------- | ----------------------------------------- | --------------------------------------- |
| `RunBeat`            | `{ runId, seq, phase, text, tense }`      | right-rail beats, present tense, synced |
| `CompositionPatched` | `{ versionId, patches, rev }`             | **the theater** — frame fills in live   |
| `RunFailed`          | `{ runId, stage, reason, recoverable[] }` | failed-state recovery                   |

`CompositionPatched` is what makes first-pass theater real rather than a spinner with jokes: the Judge streams the composition as it decides, the frame paints each pick as it lands. First beat is _pick take_. Beats are appended to `Run.beats` so a reconnect replays instead of showing an empty rail.

`rev` is a monotonic int per version. Client drops out-of-order patches. Cheap, and it prevents the one bug class that would be miserable to debug.

---

## 6. Remotion — the real answer

Both docs say don't. Both docs are answering a different question than the video is.

**What was rejected, correctly:** Remotion as the _editor_. React player, React timeline components, React in a Vue app. That rejection stands and nothing here changes it.

**What the video is actually pointing at:** Remotion as a _renderer_ — `@remotion/renderer` in a Node worker. That is a Node package that runs headless Chrome in a container. It never enters the app bundle. React never touches Vue. The stack objection dissolves because it was never about the bake.

### But the video's workflow is wrong for a product

Her loop is: Claude writes Remotion TSX per video. For one creator that's great. As our compose backend it breaks four things we already locked:

1. **Execute stops being boring.** Our doctrine is that reorder/take-out is assembled with no LLM. If the artifact is code, editing it needs an LLM. Execute becomes a Judge. That's the slot machine the doc exists to prevent.
2. **Canvas 11b stops being free.** User drags a caption 40px. Into JSON that's one path write. Into generated TSX it's AST surgery, and `locked` (§2) becomes unimplementable — so "your placement carried over" becomes a lie.
3. **The diff dies.** "Asked vs landed" on the same rows needs two comparable documents. You cannot diff two files of fresh code.
4. Plus: arbitrary LLM code executing server-side, per user, per run.

### The synthesis

> **The LLM writes JSON. Remotion renders the JSON. Claude writes the templates — at build time, in our repo, once.**

- One fixed set of Remotion compositions in `render/remotion/`, checked in, reviewed, versioned. Their entire input is `Composition` from §2 via `inputProps`.
- Judge emits validated JSON. Never code. Never TSX.
- The video's insight pays off **at development time**: Claude + Remotion is genuinely the fastest way to author our caption styles, transitions and house templates. That's where the leverage is. It's a dev tool, not a runtime.

### Why this is better than Creatomate / CE.SDK for us

|                     | Remotion (props-driven)               | Creatomate / CE.SDK                         |
| ------------------- | ------------------------------------- | ------------------------------------------- |
| Template authoring  | our repo, our review, Claude-assisted | vendor editor, vendor JSON dialect          |
| Composition schema  | **ours**                              | theirs; we translate, and translation leaks |
| Free geometry       | our DOM preview, zero vendor calls    | their SDK, "hide their timeline" forever    |
| Per-render cost     | our infra                             | per-minute vendor billing                   |
| Preview/bake parity | **our job** ← the real cost           | vendor guarantees it                        |

The honest trade: **we own parity.** DOM preview and Remotion output must agree on layout. Mitigated by `compositionLayout.ts` — one pure TS module, no framework, imported by the Vue preview _and_ the Remotion components. One layout truth, two renderers. Fixture test: render N compositions, compare frame 0 of the Remotion output against a Playwright shot of the preview.

Second trade: **render infra is ours.** Lambda (`@remotion/lambda`, fast concurrency, cold starts) or a Fly/ECS container with a queue (predictable, slower). Third: Remotion's company licence applies past 3 devs — cheap, but not free, budget it.

**Recommendation: adopt Remotion as the bake. Reject codegen-per-reel. Amend both docs** — `stack.md`'s "Remotion — React. We are Vue." is answering the UI question and reads as a blanket ban; the amendment should say _renderer yes, editor no, codegen never_.

---

## 7. Also needed for the designed screens

**`Reel List`** — seven fields flagged in `handoff/reel-list.md`. Two now resolve cleanly:

- Progress: **phase-based**, from `Run.phase` + `beats.length`, not a fake percent. The design says "Running · picking takes"; a phase index is honest and a percent isn't.
- Poster grid: `Version.coverFrameMs` + `coverFrame.ts`.

**`House Book`** — `SignatureBook` exists; add `HouseRule { origin: learned|told, text, evidenceRunIds[], acceptedAt? }`. A learning stays a _suggestion_ until `acceptedAt` is set. Nothing is learned until you say so — enforced by a nullable timestamp.

**Publish sheet** (design pending) — `Post { versionId, coverFrameMs, caption, accountId, scheduledFor, status }`.

**Failed state** (design pending) — `RunFailed.recoverable[]` is the payload the recovery screen reads: which source failed, what the retry actually is.

---

## 8. Build order

| #   | Ship                                                                            | Done when                                                          |
| --- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| 1   | `compositionSchema` + `compositionLayout` + `compositionOps`, pure, unit-tested | A composition round-trips; ops are provably pure                   |
| 2   | `Version.composition`; Judge writes a **hand-authored fixture** composition     | Editor v2 renders a real cut from the DB, no LLM, no renderer      |
| 3   | STT → `TranscriptSegment`; bin rows carry sentences                             | A bin row expands into its sentences                               |
| 4   | `compositions.patch` + `locked`; free geometry                                  | Drag a caption, reload, it stayed. No run, no credit.              |
| 5   | `compositions.planChips` + `execute` + `compositionDiff`                        | Reorder → Apply → diff on the same rows. No AI import in the path. |
| 6   | Judge on a real LLM, constrained to schema; `RunBeat` + `CompositionPatched`    | Theater: frame fills in live, `why` on every pick                  |
| 7   | Remotion bake, one composition, `renderStale`                                   | Preview and mp4 agree on the fixture set                           |
| 8   | Publish + failed recovery                                                       | After their designs land                                           |

Steps 1–5 need no LLM and no renderer. That is deliberate: the editor becomes real and demoable before either expensive dependency is chosen.

---

## 9. Open decisions

1. **Remotion adopted as bake?** (recommended yes) → amend `stack.md`.
2. **Bake infra:** Remotion Lambda vs container + queue.
3. **STT:** Deepgram (fast, cheap, good word timings) vs Whisper API (better on accents, slower). Word timings matter for step 3, later for transcript trim.
4. **Progress:** phase-based confirmed, or does the server compute a real percent?
