# Agent Video - Agentic Reel Editing

**Internal name:** Agent Video (repo: AgentVideo)  
**Status:** draft, ready for engineering scoping · **Date:** 2026-08-19 · **Audience:** Darren (build in Cursor)

---

## Problem Statement

Solo creators and experts who have a product but no reliable way to reach buyers are blocked at the content-production step, specifically editing. Internal testing already surfaced this concretely: one reel took literal hours to edit by hand, with the founder concluding "I can't live my life like that" — the learning curve on tools like CapCut is too high for someone who isn't an editor. Agent Video exists to collapse that bottleneck: trust-building content only compounds if it actually gets made. If every reel costs hours, that lane never gets fed. This MVP is the first attempt to cut editing time from hours to minutes by letting a person direct an AI editor with pinned, timestamped feedback instead of operating an editing timeline directly.

## Goals

- Cut time-to-approved-reel from hours to minutes across the founders' first dozen internally-tested videos.
- Prove the core mechanic: pinned, timestamped feedback on a draft drives an AI agent to actually execute the edit — not just hand back notes for a human to implement.
- Start capturing a pin+edit log from day one, so a compounding taste profile ("runbook") can be built on this data later without a schema migration.
- Ship something the two founders will actually keep using past the test period (the real retention signal for whether this works).
- Turn every screenshot/image uploaded during editing into a reusable, searchable personal asset — at zero extra effort — as a low-risk, high-compounding add-on.

## Non-Goals (this version)

- **Creator-clip taste-quiz onboarding** — rights/licensing for showing other creators' clips isn't solved yet, and it isn't needed to test whether the core pin→edit loop works.
- **Multi-creator style library / creator licensing** — a public-beta concern, not relevant until this leaves internal testing.
- **CapCut project-file ingestion from Fiverr editors** — a later input path for sourcing style once public beta needs external style examples; not needed while testing on the founders' own footage.
- **Conversion mechanism / funnel-diagnostic tier** — confirmed as required, but explicitly scoped as a premium, later phase. Out of this PRD entirely.
- **Live, real-time per-pin iteration** — v1 uses batch review-and-revise (submit all pins, get one new version back). Real-time is a candidate fast-follow if batch proves too coarse.
- **Open-ended natural-language pin instructions** — v1 constrains pins to a fixed action vocabulary plus an optional note, traded deliberately for execution reliability over flexibility.
- **Public users or multi-tenant accounts** — internal testing by the two founders only.

## User Stories

- As an internal tester, I want to upload raw footage and get a first-pass AI edit automatically, so I'm never starting from a blank timeline.
- As an internal tester, I want to scrub a draft and pin a specific timestamp with a specific action (trim, retime, caption edit, transition swap, add b-roll, remove b-roll) plus an optional note, so I can direct exactly what should change without operating an editing tool.
- As an internal tester, I want to submit all my open pins at once and get back a revised version, so I'm not waiting on one-at-a-time processing.
- As an internal tester, I want to review the new version in the same queue and either approve it or pin more feedback, so I can iterate until it's actually done.
- As an internal tester, I want every screenshot or image I upload while working on a reel to automatically become part of a searchable personal library, so I stop re-sourcing the same kind of b-roll every single time.
- As an internal tester, I want to see version history for a reel (v1, v2, v3…), so I can compare revisions or roll back if one made things worse.
- As Darren, I want every pin and the edit it produced logged in a structured, queryable way, so the taste-profile feature can be built on this data later without re-architecting.

## Requirements

### P0 — Must-Have

1. **Upload → first-pass edit.** Raw footage upload triggers an initial AI-generated draft via the VidIQ pipeline (at minimum `vidiq_generate_clips` + `vidiq_compose`), using default parameters — no taste profile exists yet in v1.
   - *Acceptance:* Given a raw footage file is uploaded, when processing completes, then a v1 draft appears in the Review Queue with no manual step required.

2. **Extend the Review Queue with an action-tag picker.** Each pin gets one required action tag — Trim / Retime-Speed / Caption Edit / Transition Swap / Add B-roll / Remove B-roll — plus an optional freeform note.
   - *Acceptance:* Given a user pins a timestamp, when they save the pin, then it must have exactly one action tag and may have a note; pins without an action tag cannot be saved.

3. **Batch "Submit for revision."** One action collects every open (unresolved) pin on the current version and kicks off execution.
   - *Acceptance:* Given a version has 1+ open pins, when the user submits for revision, then all open pins are sent for processing together and marked in-progress (not individually resolved yet).

4. **Pin → VidIQ mapping layer.** Translates each pin's action tag + note + timestamp into a specific VidIQ tool call with the right parameters. This is the core new engineering surface of this MVP — everything else is either existing infrastructure (VidIQ, Review Queue) or thin UI/data work around it.
   - *Acceptance:* Given a resolved batch of pins, when the orchestrator runs, then each pin maps to exactly one VidIQ tool call attempt, and any pin that fails to map is flagged rather than silently dropped.

5. **Execution orchestrator.** Runs the mapped tool calls, assembles the result via `vidiq_compose`, and attaches it as a new version.
   - *Acceptance:* Given a submitted batch, when execution finishes, then a new version (vN+1) appears in the queue linked to the pins that produced it.

6. **Version history.** Each reel shows all versions with which pins produced which version.
   - *Acceptance:* Given a reel has 2+ versions, when a user opens it, then they can see and play each version and see which pins triggered the transition between any two adjacent versions.

7. **Approve-as-is.** Marks a version as final.

8. **Pin + edit logging (taste-log).** Every pin (timestamp, action, note) and the resulting tool call + parameters is persisted, tied to the reel and version. No scoring, weighting, or UI is required in v1 — this is pure data capture for later use.
   - *Acceptance:* Given any pin is processed (successfully or not), when execution completes, then a log entry exists recording the pin, the action taken, the exact tool call/params used, and success/failure.

9. **Asset auto-bank.** Any image/screenshot uploaded during the flow is saved, auto-tagged (classification/captioning), and indexed for search. Each asset has a per-item exclude/delete option, defaulting to visible.
   - *Acceptance:* Given a user uploads an image as part of editing a reel, when upload completes, then the image appears in a personal asset library with at least one auto-generated tag, and the user can exclude it from the library without deleting the original upload's use in the reel.

### P1 — Nice-to-Have (fast-follow candidates)

- Search/filter the asset bank by tag.
- Edit or delete a pin before submitting a batch.
- Per-pin status (open/resolved) visible directly on the timeline scrubber, not just in a list view.

### P2 — Future Considerations (not built now, but should inform architecture)

- Taste-profile scoring/weighting UI built on top of the pin+edit log.
- Live, real-time per-pin iteration instead of batch.
- Creator-clip rubric-quiz onboarding; multi-creator style library.
- CapCut project-file ingestion as an alternate taste-learning input.

## Architecture & Data Model

Core entities:

- **Reel** — `id`, `raw_footage_ref`, `created_at`, `status`
- **Version** — `id`, `reel_id`, `version_number`, `source` (`initial_generate` | `revision`), `vidiq_refs` (which tool outputs composed it), `created_at`
- **Pin** — `id`, `version_id`, `timestamp_start`, `timestamp_end` (nullable — point vs. range pin), `action_tag` (enum: trim / retime_speed / caption_edit / transition_swap / add_broll / remove_broll), `note` (text, optional), `status` (open/resolved), `created_at`
- **Asset** — `id`, `source_reel_id` (nullable), `file_ref`, `tags` (array), `embedding_ref` (optional, if semantic search is used instead of/alongside fixed tags), `excluded_from_bank` (bool), `created_at`
- **TasteLogEntry** — `id`, `pin_id`, `action_tag`, `resulting_vidiq_call` (tool name + params used), `version_before`, `version_after`, `success` (bool), `created_at`

**Pin → VidIQ mapping table** (starting hypothesis — confirm against live MCP tool schemas):

| Action tag | VidIQ tool(s) |
|---|---|
| Trim | `vidiq_edit_media` |
| Retime / Speed | `vidiq_edit_media` |
| Caption Edit | `vidiq_compose` (or a dedicated caption path if one exists in the tool set) |
| Transition Swap | `vidiq_compose` |
| Add B-roll | `vidiq_generate_broll` → `vidiq_compose` |
| Remove B-roll | `vidiq_edit_media` / `vidiq_compose` |

## Success Metrics

**Leading indicators:**
- Time from upload to first AI draft (baseline unknown — measure on first reel, then track).
- Time from first draft to approved version, across the first 12 internally-tested reels — target: a clear downward trend.
- % of submitted pins that map successfully to a working tool call without manual fallback — target 90%+ for the six-action vocabulary.

**Lagging indicators:**
- Whether real per-reel editing time drops from "hours" to under 20 minutes by the end of the 12-reel test.
- Whether the founders keep using the tool voluntarily after the formal test period ends.

## Open Questions

- Where does composition/rendering actually execute — entirely inside VidIQ's hosted pipeline, or does anything need local/server-side processing?
- Exact parameter schemas for the six VidIQ tools — blocking for building the mapping layer precisely.
- Auth/scoping — even for two internal users, do we need basic account separation, or is single-tenant fine for this phase?
- Is the six-item action vocabulary sufficient for the first dozen test reels?
- Asset bank sensitive-content handling — auto-exclude anything with detected text/faces by default, or manual-exclude only?

## Timeline Considerations

1. Spike: pull and confirm real VidIQ tool param schemas.
2. Build P0 flow end to end on a single test reel.
3. Dogfood across the first dozen internal reels; track metrics.
4. Evaluate before scoping P2 or public-beta work.
