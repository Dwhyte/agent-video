# Agent Video - Agentic Reel Editing

**Internal name:** Agent Video (repo: `NodeApps/AgentVideo`)  
**Status:** in build · locked product 2026-08-23 · **First draft:** 2026-08-19  
**Audience:** Darren (build in Cursor)  
**Stack:** Node — [stack.md](./stack.md) · [agentic-composition-flow.md](./agentic-composition-flow.md)  
**Editor companion:** [reels/reel-editor.md](./reels/reel-editor.md)

**Lock:** SignatureBook constrains; mapper/LLM writes JSON; Remotion executes; Nuxt/tRPC/Trigger own domain, jobs, and files.

The Aug 19 one-file / Clippo / VidIQ-as-editor PRD is **superseded**. Keep problem, SignatureBook, pins, metrics. Change ingest, runs, and the editor.

---

## User goal

A creator who is not an editor directs an AI editor that already knows their taste, so a **session of takes** becomes one published reel in minutes — not hours in CapCut or Instagram Edits.

The user is a **director**. The agent is the worker. Success is a new version that is actually edited.

## Real-world session (Edits)

People dump **many sources** (takes + stills) into **one** edit, find takes by **caption**, pick, assemble, dress, tap the preview to fix a word or move a title. They do not upload one long file as “the reel,” and they do not create seven posts to hold seven takes.

**Reel owns the bin. Project = shelf of outputs.**

## Agentic experience

1. Multi-import into **one reel**. Optional prompt. **Run signature** (Judge).
2. Stay on `/reels/{id}`. Theater on the 9:16: first beat is **pick take**. Right rail = beats. Unused bin cards show a **reason**.
3. After v1: **bin** is the cut list (take out / bring in / reorder) → **Apply cut list** (Execute). Pins + notes → **Run** (Judge). Canvas tap → free geometry / typo.
4. **Publish**. Bin stays for a recut.

Batch jobs. UI still *plays* the edit. Spinner overlay is a placeholder to delete.

---

## Current vs intended

| Surface | Now | Intended |
|---|---|---|
| Home `/` | Greeting + Recent | Keep. Card = watch. |
| Nav | Reels `/queue` | Keep the name. Queue is a view. |
| Reels | One card per uploaded **file** | One card per **output**. Many files already inside. |
| Reel editor | Player + dock + spinner | Theater + bin + beats/Ask + canvas 11b |
| Agent chrome | **AI Chat** stub | Kill. Rail = beats / Ask. |
| Create | One file | Multi-select. “5 clips → 1 reel.” |
| Compose | Stub MP4 + native `<video>` | **Composition JSON** is the edit; Remotion Player preview; pin → patch; Publish bakes MP4. VidIQ is not in the pipeline. |
| Assets / Discovery | Stubs | Out of this pass. |

---

## Problem Statement

Solo creators and experts who have a product but no reliable way to reach buyers are blocked at editing. One reel took hours by hand — “I can't live my life like that.” CapCut / Edits are too much editor for someone who isn’t one. Agent Video collapses that: **direct an agent through a bin and a canvas**, not a timeline.

## Goals

- Cut time-to-published-reel from hours to minutes on the founders’ first dozen internally-tested **sessions** (multi-take, not one tape).
- Prove: first pass **picks and assembles**; the human can **Apply** a cut list without the agent re-judging; canvas fixes don’t cost a Judge Run.
- Log pins, cut-list applies, and layer overrides from day one for a later **SignatureBook** taste profile.
- The two founders keep using it after the test.

### Product vocabulary

| Meaning | Term |
|---|---|
| House taste | **SignatureBook** |
| First pass (Judge) | **Run signature** |
| Judge with pins / notes | **Run** |
| Assemble exactly this list | **Apply cut list** |
| Approve | **Publish** |
| In flight | **Running signature** |
| Ready | **Last run · vN** |

Live labels to align: **Run Video** → Run signature; **AI Chat** → gone.

---

## Non-Goals (this version)

- Timeline / magnetic NLE (even “optional”) — time surface is **transcript of the cut**, next.
- Project as the edit session.
- VidIQ / Opus / Reap as the compose backend (long→shorts is a later tool).
- Creator-clip taste-quiz, multi-creator licensing, CapCut project ingest.
- Conversion / funnel tier.
- Live per-pin tooling (theater can still look live).
- Open-ended pins as the only mechanic (notes optional; structure is the bin).
- Public multi-tenant.
- Credits dashboard.
- Assets / Discovery / SignatureBook editor as products this week.

---

## User Stories

- As a tester, I want to upload **several clips** into **one reel** so the agent has a real session, not one tape.
- As a tester, I want each talking-head source labeled by **caption** so I can tell takes apart.
- As a tester, I want to watch the first pass **pick takes on the frame**, with unused cards showing **why** they were left out.
- As a tester, I want to **take out / bring in / reorder** the cut list and **Apply cut list** so the rebuild is exactly what I specified.
- As a tester, I want pins + notes to **Run** (Judge) when I want the editor to choose.
- As a tester, I want to tap a caption or clip on the 9:16 to move, resize, restyle, or fix a typo **without credits**.
- As a tester, I want **Use other take** as a pin (paid), with the bin as the picker.
- As a tester, I want **Publish** when it’s done, and the bin still there to recut.
- As Darren, I want every Judge/Execute and override logged for SignatureBook later.

---

## Requirements

### P0 — this lock

1. **Multi-source ingest.** Create overlay: multi-select → one `Reel` with many `SourceClip`s. Optional name, project, prompt, auto-run.
   - *Acceptance:* Four files in, one Reels card, four sources on the reel.

2. **Source identity.** Talking-head clips get a transcript/caption (STT or labeled stub). Unused after first pass show a one-line **reason**.
   - *Acceptance:* Takes can be distinguished without playing video.

3. **Run signature (Judge).** Trigger first pass: pick takes, assemble, dress via composition JSON + engine. Theater + beat rail. No spinner-as-product.
   - *Acceptance:* User stays on the reel; first visible beat is pick-take.

4. **Bin as cut list.** In the cut (ordered) / Not used. Take out, bring in (tap = end), reorder, replace. Queue, then **Apply cut list** (Execute: no LLM re-pick).
   - *Acceptance:* Apply rebuilds exactly the list. Row **diff** after. Named warning if captions will be rewritten.

5. **Judge vs Execute.** One chrome slot. Structure-only → Apply cut list. Any note / Caption Edit rewrite / first pass → Run / Run signature.
   - *Acceptance:* Execute never changes unused reasons or rewrites copy unprompted.

6. **Pins + Ask.** Playhead menu: existing six actions + **Use other take**. Queue in Ask. **Run** = Judge batch.
   - *Acceptance:* Caption Edit subtitle states free canvas vs paid ask.

7. **Canvas 11b.** Select layer: pause; dark toolbar; drag/resize; caption font/color/text; range as text + scrubber highlight. Save = render, no Judge. Overrides reapplied after Runs (style always; text unless footage/copy changed).
   - *Acceptance:* Typo + nudge persist across Execute; a Caption Edit Run may replace words and warns first.

8. **Versions + Publish.** v1, vN+1 from Judge or Execute. Publish marks final.

9. **Logging.** Persist run kind (judge/execute), cut list, pins, tool/engine payload, overrides, success/fail.

### P1

- Transcript of the **cut** as the time tool (delete sentence → shorten).
- Edit/remove a queued chip before Run / Apply.
- Stills / b-roll duration control (no fake transcript).
- Searchable asset bank (old P0 #9 — demoted; bin ≠ `/assets`).

### P2

- SignatureBook scoring UI.
- Optional cut strip only if transcript fails stills.
- Long-form → shorts via VidIQ/Opus (separate job).
- Live per-pin; public beta; CapCut ingest.

---

## Architecture & data model

```
User
  ├── SignatureBook
  └── Project[]                 folder of outputs
        └── Reel[]              one published cut
              ├── SourceClip[]  the bin (takes + b-roll)
              ├── LayerOverride[]  canvas geometry / style
              ├── AskThread
              ├── Run[]         kind: judge | execute
              └── Version[]
                    └── Pin[]
```

**Signature resolution (Judge):** reel book → project (supersede | addon) → house.

**Queue** is a view. Opening a reel = editor.

Core additions vs today:

- **SourceClip** — `reelId`, `storageKey`, `kind` (`talking_head` | `broll`), `transcript`, `duration`, `sort`, `inCut`, `rejectReason?`
- **Run.kind** — `judge` | `execute` (map from today’s `initial_generate` / `revision` + a flag, or replace)
- **LayerOverride** — reel-level transform/style keyed by layer role / caption id
- Drop treating `rawFootageKey` as the only input (keep nullable for back-compat or migrate to sources)

Compose: **composition JSON + Remotion Player + in-process bake**. VidIQ is not in the pipeline.

---

## User flows

### A — Session in

1. Plus → Upload footage → multi-select → one reel.
2. Run signature → theater + reasons on unused.
3. v1 in Reels / Recent.

### B — Architecture

1. Open reel. Bin: In the cut / Not used.
2. Take out / bring in / reorder. **Apply cut list.**
3. Diff. Placement carried over.

### C — Direct

1. Scrub, pin, Ask. **Run** if notes/judgment.
2. Tap caption/clip. Free save.
3. Publish.

### D — Reel SignatureBook (later)

Empty = inherit. CTA: **Run with this reel’s signature**.

---

## UX surfaces

| Surface | Feel | Where |
|---|---|---|
| Chrome | Light raised header, quiet | `app/layouts/app.vue` |
| Create | Overlay, multi-file | `UploadFootageDialog` |
| Bin | Caption cards + reasons | Reel page — one home |
| Theater | 9:16 + beats | `reels/[reelId].vue` |
| Object toolbar | Always-dark Cloud | Stage / pin language |
| Ask | After run, same rail | Not AI Chat drawer |
| SignatureBook | White paper | `SignatureBookDialog` |

---

## Success metrics

**Leading:** upload-session → v1 time; v1 → publish time (12 sessions); % Execute applies that match the requested list (target ~100%); % Judge pins that map to an engine op.

**Lagging:** per-reel time under 20 minutes; founders still using it.

---

## Open questions

- Creatomate vs CE.SDK headless — pick by Day 1 trial, hide timeline either way.
- STT provider (Whisper vs Deepgram) once stubs lie.
- Whether `RunKind` stays `initial_generate`/`revision` plus `judge`/`execute`, or one enum.
- B-roll duration UX (P1).

VidIQ tool schemas are **not** blocking first pass.

---

## Build order

See [locked-product.md](./locked-product.md) five-day table. Spike the compose engine, not VidIQ.
