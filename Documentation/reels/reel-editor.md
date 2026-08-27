# Reel Editor — build spec

Replaces the editor at `app/pages/(app)/reels/[reelId].vue`. Design reference: `Reel Editor v3.dc.html` in the design project (v2 is kept only for comparison — build v3).

Backend contract lives in `[reel-editor-v2-backend.md](./reel-editor-v2-backend.md)` — the Composition document, the three verbs (Judge / Execute / Bake), and the schema additions. **Read §2 of that doc first**; this spec assumes `Version.composition` exists. Steps 1–5 of its build order need no LLM and no renderer, and this UI is buildable against a hand-authored fixture composition.

---

## 0. The one change from v2

**A four-lane timeline replaces both the right-rail cut list and the left "On-screen changes" panel.**

Those two panels were flattened views of the same Composition tracks. The timeline is the honest view: same data, in time, with duration and position visible. Both panels are deleted.

```
DELETE  app/components/reels/editor/ReelOnScreenChangesDrawer.vue
DELETE  app/components/reels/editor/ReelCutRailDrawer.vue
DELETE  app/components/reels/editor/ReelScrubber.vue      → becomes the timeline
REWRITE app/components/reels/editor/ReelInspectBar.vue    → panel popover only (see §5)
KEEP    app/components/reels/ReelPlayerStage.vue          → the frame, unchanged
KEEP    app/components/reels/ReelPlayerHud.vue, ReelControlDock.vue → transport moves into the timeline header; strip what duplicates it
```

New:

```
app/components/reels/editor/ReelTimeline.vue        the zone: header + ruler + 4 lanes + playhead
app/components/reels/editor/ReelTimelineLane.vue    one lane: gutter + track + blocks
app/components/reels/editor/ReelTimelineBlock.vue   one block: fill, label, trim handles
app/composables/useTimelineGeometry.ts              time ↔ px, gapless shot starts, label fitting
app/composables/useCompositionEdits.ts              free patch vs queued edit (see §6)
```

---

## 1. Layout

```
┌──────────────────────────────────────────────────────────────┬──────────────┐
│ topbar: back · name · status chip · saved · play · Publish ▾  │              │
├──┬───────────────────────────────────────────────────────────┤   right rail │
│  │                                                           │   352px      │
│n │                   frame (9:16, scales to fit)             │              │
│a │                                                           │  Transcript  │
│v │              ┌ panel popover (only when open) ┐           │  / Not used  │
│  ├───────────────────────────────────────────────┤           │              │
│  │ TIMELINE ZONE  (fixed 214px, always open)     │           │  ─────────── │
└──┴───────────────────────────────────────────────┴───────────┴──────────────┘
```

- Nav 56px, right rail 352px, centre flexes. **No left panel.**
- Timeline zone is `flex: none`, always open. The frame shrinks to fit — never the timeline.
- Zone height **214px** = header 38 + ruler 18 + lanes 150 + padding 8.
- Lane heights are deliberately unequal — it separates the tracks faster than colour alone: **Shots 48, Captions 35, Overlays 35, Sound 32.**
- Lane gutter **96px**, then the track fills the rest.

---

## 2. The timeline

### Time → pixels

```ts
total = sum(shot.len for shot in cut)          // NOT a fixed 30s
pps   = trackWidth / total                     // fit-to-width, no zoom
x(t)  = t * pps
```

**Fit-to-width, no zoom control.** You always see the whole reel — that is the point of watching the agent work. Cost: caption blocks are 46–83px, so labels truncate (see §3). Do not add zoom until a user asks; it re-introduces the pro-editor affordance we are avoiding.

`trackWidth` comes from a `ResizeObserver`. **It settles ~600ms after a width change** — anything measuring block geometry sooner reads stale values.

### Lanes — fixed at four, no "add track"

| Lane     | Track                        | Colour           | Content                      |
| -------- | ---------------------------- | ---------------- | ---------------------------- |
| Shots    | `composition.tracks.picture` | blue `#3d78ef`   | filmstrip, gapless, numbered |
| Captions | `.caption`                   | violet `#6f64f0` | text blocks                  |
| Overlays | `.overlay`                   | amber `#c9821c`  | stills / PIP                 |
| Sound    | `.audio`                     | rose `#c2578c`   | one bed + waveform           |

**There is no plus button and no add-track affordance, ever.** That is the line between this and CapCut. The lane set is the Composition's track set.

Gutter shows name + count + **cadence subline**:

- Shots `avg 10.0s` (mean shot length)
- Captions `every 2.1s` — **combined captions + overlays** rate, because "house pace" counts every on-screen change. Turns amber when it drifts >0.45s from the signature's target, with the reason on hover.
- Overlays `one per 5.2s`
- Sound `bed 40%`

House pace is a signature concept; without this number the user cannot tell whether the reel hits it. Do not measure captions alone against it — that reads as drift when there is none.

### Shots lane = filmstrip

Frames tile at **46px** with 1px dividers, on near-black `#0e1015` rather than a colour fill. This is the strongest argument for having a timeline: you see _where_ a cut lands.

- Needs a new artifact: **per-shot frame thumbnails at ~1 frame / 1.5s of source.** Not in the backend plan — add it to `renderService` / a `frameStrip` job, keyed by `sourceClipId` + in-point, cached in blob storage. Budget this; it is the one new cost the timeline introduces.
- Identity sits in a chip bottom-left: `1 · Take 3 · 10.4s`. Number and length update live while trimming.

### Playhead

Full-height line across ruler + lanes with a square cap, `x = gutter + 8 + x(t)`.

---

## 3. Block labels — fit them in JS, not CSS

CSS truncation always keeps the head, so two captions sharing a prefix both render `the bottleneck` with no ellipsis. Two-pass, per lane:

```ts
// 1. head-fit every label against its measured box (canvas measureText)
fitted = headFit(label, cap, font);
// 2. only labels that collide with a sibling get middle-truncated
if (count(fitted) > 1) fitted = midFit(label, cap, font); // "the bottlen…is editing"
```

Rules that must hold — assert them in a test:

- **No** `word-break: break-word`**.** Mid-word fragments ("Publi sh", "Time line") read as words that do not exist; that is worse than no label.
- Two-line wrap (9px, clamp 2) **only when the longest word fits the box**; otherwise one line with an ellipsis.
- The rendered string must equal the DOM string — never let CSS clip, or truncation becomes silent.
- **No two blocks in one lane may render the same string.**

Current result at 1440: 7 of 9 captions render in full; `the bottleneck is edi…` vs `the bottleneck was n…`; overlays `Desk still`, `Cut list`, `Tim…`, `Run fi…`, `Publ…`.

Trim handles are 6px pills inset 2px, hidden below 30px block width; labels pad 8px to clear them.

---

## 4. Timeline header — one slot, four claimants

```
▷ ◁ ▷| |◁   0:10 / 0:30   [icon] "caption text" · 0:10  caption   ···   Edit words  Style  Colour  Size  Place  Duplicate   ⌫ deletes
└ transport ┘└ clock ┘└──────── status slot ────────┘                  └──────── tools ────────┘└ hint ┘
```

The **status slot answers "what is happening"** — the agent's answer while running, yours while editing. Same position, both modes. Precedence, highest first:

1. **Apply diff** banner (dismissible)
2. **Ripple** notice — _"Shots 2 and 3 slid 2.3s earlier."_ Auto-expires 5.4s, dismissible, and cleared by any non-shot selection. A transient notice must never behave as permanent state.
3. **Agent beat** while running
4. **Selection** — the resting state. Shows the caption's **full text**, capped 290px. Empty state: _"Nothing selected — click the frame or a block."_

**Tools are chips in this row, not a floating bar.** Single-line, icon + label, 26px. The queued-verb chips (Other take, Trim, Speed, Effects) keep an amber dot. The active chip lights while its popover is open.

The `⌫ deletes` hint must be a `flex: none` **sibling of the tools container, not inside it** — the tools container is `overflow-x: auto`, and a trailing child gets scrolled away when a long caption name squeezes the row.

---

## 5. Panel popover

Style tiles, colour swatches and sliders need more than a 38px strip. `ReelInspectBar.vue` becomes a small dark popover anchored **above the timeline's right edge**, shown only when a panel is open. Timeline geometry never shifts.

---

## 6. What is free, what is queued

This is the doctrine, and it maps to `useCompositionEdits`:

| Gesture                                                                      | Verb        | Server                                                                                                   |
| ---------------------------------------------------------------------------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| Drag a caption/overlay in time; drag its edge for length; move the music bed | **free**    | `compositions.patch` — JSON Patch, no new Version, no run, no credit. Adds the touched path to `locked`. |
| Reorder a shot; trim a shot                                                  | **Execute** | queued → `compositions.execute`. Deterministic, **zero AI imports in the path.**                         |
| A note, a pin, a pace change                                                 | **Judge**   | `compositions.judge`                                                                                     |

**Nothing on the timeline is ever a Judge.**

Free saves toast _"Timing saved — no run needed"_ and set `renderStale = true`. Preview is our own DOM, so it stays truthful; only the mp4 goes stale, and Bake is on us.

### Trim ripple

The shots lane is gapless, so trimming shot _i_ shifts everything after it. **Show it** — blocks slide and the header names the shift. Then queue it.

Queued items need a **stable key and upsert**, not append: three trims of one shot are one entry stating the cumulative delta from the last committed version's length (`baseLens`, snapshotted at every `finishRun`), not three contradictory entries. Return the shot to its committed length and the entry deletes itself.

---

## 7. Keyboard

Register on `window` in `onMounted`, not as a template `@keydown` on a focusable wrapper. Every block's `mousedown` calls `preventDefault()`, so nothing ever focuses the wrapper and the handler never fires. **Do not have both** — two handlers means one Delete destroys two things.

| Key                    | Action                                                             |
| ---------------------- | ------------------------------------------------------------------ |
| `Delete` / `Backspace` | delete selected caption/overlay; take selected shot out of the cut |
| `←` `→`                | step through on-screen changes                                     |
| `Space`                | play / pause                                                       |
| `Escape`               | close the panel                                                    |

Guards: bail when `e.target` is `INPUT` / `TEXTAREA` / contentEditable, or while editing caption text. Refuse to remove the last remaining shot (_"that's the only shot left — bring another in first"_). The music bed says mute or swap instead of deleting.

Delete has no chip — the `⌫` hint in the header is its only advertisement, so it must always be visible (§4).

---

## 8. Run theater

The lanes fill in as the agent commits, staged to the beats — this is what a text progress rail cannot do.

Reveal windows as fractions of the run: **shots 2–42%, captions 38–74%, overlays 56–88%, sound 72–84%.** Within a window, item _i_ of _n_ appears at `(i + 0.85) / n`. Captions must not land before the shots they sit on.

- Just-committed block flares (white ring + glow) for ~0.7s.
- Active lane's gutter icon rings in its own colour.
- Blocks are `pointer-events: none` while running.
- Right rail shows **sources being read** — green tick for in-the-cut, grey ✕ for held back. Not a beat list; the beat is one line in the timeline header.

Drive from `CompositionPatched` (`{ versionId, patches, rev }`) and `RunBeat` (`{ runId, seq, phase, text }`). Append beats to `Run.beats` so a reconnect replays instead of showing an empty rail. Drop out-of-order `rev`.

---

## 9. Right rail — two tabs only

**Transcript** (default) and **Not used**. The cut list is gone; it is the shots lane now.

- Transcript: spoken lines grouped by shot, struck where the editor cut them, with the reason. `Cut` / `Put back` per line → queues.
- Not used: held-back sources with the agent's `rejectReason`, and anything you took out. Two voices, styled differently — the agent's reason in plain grey, yours in italic (_"You took this out — still in v2 until you apply."_). Each row expands to its transcript sentences. `Bring in` appends to the shots lane at source length.
- Footer: queued list, casualty warning, the composer input, and the one button slot — `Apply cut list` / `Run` / `Run signature again`, chosen by what is queued.

---

## 10. Failed state

Lives in the rail, not a full-screen error, because **the last good version is still the reel** — v2 keeps playing, the canvas stays editable, Publish stays enabled.

Name which sources choked and why in plain language. Recovery is a decision about _sources_ (`Leave out` / `Put back` per file); the primary button relabels to match: _Retry all six_ → _Retry 1, drop 1_ → _Run with the other 4_. First-run failure is the only empty frame, and it says so.

Needs `RunFailed.recoverable[]` = `{ sourceClipId, stage, reason, retryable }`, and `compositions.judge` must accept `excludeSourceClipIds[]`. **A failed run must never null the previous Version.**

---

## 11. Tokens

From `app/theme/tokens.ts`. Timeline zone is dark by default (continuous with the frame; you judge an image against neutral dark) — a light variant exists but is secondary.

```
ink        #1a1a22   text            zone bg    #14151b
muted      #6b6b78   dim text        lane line  rgba(255,255,255,.07)
border     #e7e7ec                  track bg   rgba(255,255,255,.028)
primary    #5b50e8   agent only
```

Lane colours are identity, quietened for the timeline (`dark` shades in the DC). Selection and emphasis stay ink/white — **colour never carries selection.**

---

## 12. Do not build

- A fifth lane, an "add track" button, or a zoom control.
- The left "On-screen changes" panel or a rail tab mirroring the lanes. It is the same data twice.
- A floating tool bar over the frame. Tools live in the timeline header.
- A Delete chip. Keyboard only.
- Frame-accurate trim as the primary affordance. If the fastest path to a good reel is dragging edges frame by frame, we have rebuilt the thing we are replacing.

---

## 13. Acceptance

1. A hand-authored fixture composition renders a real cut — filmstrip, captions, overlays, bed — with no LLM and no renderer running.
2. Drag a caption 40px right, reload: it stayed. No run, no credit, no new Version.
3. Trim shot 1 three times: blocks slide, header names the shift, **one** queued entry with the cumulative delta. Drag it back to committed length: the entry disappears.
4. Reorder two shots → `Apply cut list` → diff rings the moved blocks and names the change. No AI module is in the call path.
5. One `Delete` with focus on a tool chip removes exactly one item. One `→` steps exactly one item.
6. Every caption selection keeps `⌫ deletes` visible at 1440.
7. No two blocks in a lane render the same string; no label breaks mid-word; every truncation shows an ellipsis.
8. During a run the lanes fill in beat order — takes, then the captions on them, then stills, then the bed — and a reconnect mid-run replays the beats.
9. A failed run leaves v2 playing and Publish enabled.
