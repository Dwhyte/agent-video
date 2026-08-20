---
name: AgentVideo Product Roadmap
overview: Update the PRD with SignatureBook hierarchy, two-mode UX, pin→Ask→Run, and a Vouch-style AdaptiveOverlay create origin from the dock plus; then ship the Clippo-shaped reel editor. StageMenu stays pin-only.
todos:
  - id: prd-vocabulary
    content: Add Product vocabulary subsection to Documentation/prd.md; rename runbook/submit/approve to SignatureBook/Run/Publish
    status: pending
  - id: prd-hierarchy
    content: "Add App model hierarchy section: User → Project → Reel, SignatureBook inheritance, AskThread, Run entity"
    status: pending
  - id: prd-flows
    content: Add User flows (write/run/watch/override), create overlay, and UX surfaces table to Documentation/prd.md
    status: pending
  - id: prd-p0-updates
    content: Update existing P0 items and user stories for popover picker, Ask rail, Run verb, and plus→create overlay
    status: pending
  - id: create-overlay
    content: "Plus opens AdaptiveOverlay (Vouch CreateJobOverlay pattern): New action list; stop routing plus to /queue"
    status: pending
  - id: reel-editor-route
    content: Add /reels/[reelId] page; redirect /queue/[reelId] → /reels/[reelId]; update Home/Queue links and header back
    status: pending
  - id: reel-editor-shell
    content: "Build app/pages/(app)/reels/[reelId].vue — Clippo layout: Ask rail placeholder + portrait player + header status"
    status: pending
  - id: ask-rail
    content: Build ReelAskRail + Pinia queued pin messages; wire PinActionMenu select to append chips (no execute)
    status: pending
  - id: playhead-popover
    content: Move PinActionMenu to scrubber/playhead anchor on editor; remove sidebar pin form from queue show
    status: pending
  - id: run-overlay
    content: Add Run CTA + Running signature overlay + Publish copy; mock status transition via tRPC
    status: pending
  - id: tests-editor
    content: Add type-check coverage for reel editor routes; manual/browser QA for plus→New overlay, editor nav, playhead pin menu
    status: pending
isProject: false
---

# AgentVideo — PRD updates + full build plan

> **Stack:** Nuxt 4, Vue 3, Vuetify 4, tRPC, Pinia Colada, Prisma, Trigger.dev  
> Adapted from Cursor plan `agentvideo_product_roadmap_9fadb1ce` (Laravel/Vouch references mapped to this repo).

---

## Current state (already landed)

| Done | Location |
| --- | --- |
| Home cards link to `/queue/{id}` | [`app/pages/(app)/index.vue`](app/pages/(app)/index.vue) |
| Queue list + upload flow | [`app/pages/(app)/queue/index.vue`](app/pages/(app)/queue/index.vue) |
| Queue show — player, sidebar pin form, batch submit, approve | [`app/pages/(app)/queue/[reelId].vue`](app/pages/(app)/queue/[reelId].vue) |
| SignatureBook shell (placeholder copy) | [`app/components/shell/SignatureBookDialog.vue`](app/components/shell/SignatureBookDialog.vue), [`useSignatureBook`](app/composables/useSignatureBook.ts) |
| AdaptiveOverlay primitive | [`app/components/adaptive/AdaptiveOverlay.vue`](app/components/adaptive/AdaptiveOverlay.vue) |
| App shell — dock, header, sidebar | [`app/layouts/app.vue`](app/layouts/app.vue), [`AppBottomNav`](app/components/shell/AppBottomNav.vue), [`AppDesktopHeader`](app/components/shell/AppDesktopHeader.vue) |
| Reels tRPC + Trigger tasks | [`server/trpc/routers/reels.ts`](server/trpc/routers/reels.ts), [`server/trigger/`](server/trigger/) |
| Asset bank | [`app/pages/(app)/assets/index.vue`](app/pages/(app)/assets/index.vue) |
| Global SSR off, density tokens, grouped sidebar nav | [`nuxt.config.ts`](nuxt.config.ts), [`app/constants/appNav.ts`](app/constants/appNav.ts) |

**Not done:** `StageMenu` / `PinActionMenu`, dedicated reel editor route, Ask rail, playhead-anchored popover, Run overlay, plus→create overlay, PRD hierarchy sections, Project/SignatureBook/AskThread models.

Plus today: dock and header both `navigateTo('/queue')`. Queue is not the create verb.

---

## Design clarification (locked)

Two surfaces, one shell — **not** one screen. **Two overlays, two jobs** — do not mix them.

```mermaid
flowchart TB
  plus["Dock or header plus"]
  create["AdaptiveOverlay New"]
  sig["SignatureBook white doc"]
  ask["Ask rail"]
  player["Portrait player Clippo"]
  pinMenu["StageMenu pin actions"]

  plus --> create
  create -->|"Upload footage"| player
  sig -->|"Run signature"| player
  player -->|"Pin at playhead"| pinMenu
  pinMenu --> ask
  ask -->|"Run"| job["Running signature overlay"]
```

### Overlay split (locked)

| Trigger | Surface | Primitive | Inspired by |
| --- | --- | --- | --- |
| **Plus** (dock + header) | Big **New** overlay: action rows | [`AdaptiveOverlay.vue`](app/components/adaptive/AdaptiveOverlay.vue) — sheet on mobile, dialog on desktop | Vouch `CreateJobOverlay` + action list |
| **Pin on the cut** | Small always-dark popover | `StageMenu` / `PinActionMenu` (to build) | Laravel Cloud menu |

**Plus must not wrap StageMenu.** Plus emits `openCreate`. Layout opens AdaptiveOverlay. Header plus uses the same composable so origins do not diverge.

Stop `navigateTo('/queue')` from plus. Queue is a **list of runs**, not the create verb.

### Other locked references

- **Clippo screenshot** = editor **layout**: light left rail + portrait 9:16 on a light gray canvas.
- **Signature** = header book (white card). **Ask** = left rail on the reel page. Plus = **attach and run**. Book = **write taste**.
- **Fabric compact pill** = optional plus tile highlight on dock — later slice.

---

## Part 1 — PRD edits ([`Documentation/prd.md`](Documentation/prd.md))

Add sections after **Architecture & Data Model**. Update vocabulary in prose where it helps clarity.

### 1A. Product vocabulary (new subsection near top of Goals)

| Old internal term | Product term |
| --- | --- |
| runbook / playbook | **SignatureBook** |
| generate first pass | **Run signature** |
| submit for revision | **Run** (with queued pins) |
| approve as-is | **Publish** |
| processing | **Running signature** |
| ready + version N | **Last run · vN** |

Reel override CTA: **Run with this reel's signature**.

### 1B. App model hierarchy (new section)

```
User
  ├── SignatureBook              house taste (default for all projects/reels)
  ├── Asset[]                    personal bank
  └── Project[]
        ├── SignatureBook?         optional; mode = supersede | addon
        └── Reel[]                 talking-head videos
              ├── SignatureBook?   "this reel" page; empty = inherit
              ├── AskThread        agent surface for this reel
              └── Version[]
                    └── Pin[]      queued until Run; also mirrored in Ask
```

**Signature resolution at Run time:**

1. Reel book with content → **wins**
2. Else project book → **supersede** replaces house, **addon** merges on top
3. Else house book

**Queue** is a view of runs, not a domain entity. Opening a reel = editor. Opening Signature = white card. Plus = New overlay.

Extend Prisma schema (later slice):

- **SignatureBook** — `ownerType` (`user` \| `project` \| `reel`), `ownerId`, `mode`, `blocks` (json)
- **Project** — `userId`, `name`
- **AskThread** — `reelId`, `messages` (json or normalized)
- **Run** — `reelId`, `versionBefore`, `versionAfter`, `resolvedSignatureRef`, `status`, timestamps

Keep existing **Reel**, **Version**, **Pin**, **Asset**, **TasteLogEntry**; add `projectId` on Reel.

### 1C. User flows (new section)

**Flow A — Write once, run every reel**

1. User opens **SignatureBook** (header book icon) → edits house taste. Primary CTA: **Run signature**.
2. Optional: **Plus** → **New** → **New project** (later) → optional project SignatureBook.
3. **Plus** → **Upload footage** → first **Run** → v1 in Queue / Recent.
4. Opening a reel card is **watch**, not create.

**Flow B — Watch and direct (reel editor)**

1. Click Recent reel card → `/reels/{id}` editor.
2. Left: **Ask** rail (empty → composer + queued pin chips).
3. Right: portrait player + scrubber (Clippo shape).
4. Scrub → drop pin → **StageMenu** popover → structured prompt lands in Ask (status `open`, not executed).
5. **Run** → overlay **Running signature** on player.
6. New version → **Last run · vN** in header. Pin again or **Publish**.

**Flow C — This reel override**

Optional SignatureBook scoped to the reel. Empty = inherit. CTA: **Run with this reel's signature**.

### 1D. UX surfaces (new section)

| Surface | Feel | Implementation |
| --- | --- | --- |
| App chrome | Dark dock, thin header | [`app/layouts/app.vue`](app/layouts/app.vue) |
| Create (plus) | Full overlay / sheet, action rows | AdaptiveOverlay + `CreateActionMenu` |
| SignatureBook | White floating document | [`SignatureBookDialog.vue`](app/components/shell/SignatureBookDialog.vue) |
| Reel editor | Light canvas, Ask left, portrait player right | New `reels/[reelId].vue` |
| Pin popover | Always-dark Cloud menu | `StageMenu` / `PinActionMenu` (new) |
| Job status | Quiet overlay, not chatty | Header + player overlay |

### 1E. Update existing P0 items (wording only)

- P0 #1: first-pass upload starts from **Plus → Upload footage**, not navigating to Queue.
- P0 #2: action picker is **playhead popover** (`PinActionMenu`), not sidebar form.
- P0 #3: rename to **Run** — collects open pins from Ask + executes batch.
- P0 #7: **Publish** (was approve-as-is).
- User stories: SignatureBook, project hierarchy, plus→New overlay.

---

## Part 2 — Engineering slices

### Slice 0 — Pin menu components (small)

Build Cloud-style components (not yet in repo):

- `app/components/stage/StageMenu.vue`, `StageMenuItem.vue`
- `app/components/reels/PinActionMenu.vue`
- Always-dark chrome in [`app/assets/css/vuetify-overrides.css`](app/assets/css/vuetify-overrides.css) (`.stage-menu`)
- **Do not reuse StageMenu for plus.**

### Slice 0.5 — Create origin (Vouch AdaptiveOverlay)

Reference: Vouch `CreateJobOverlay` under `/Users/manchild/code/NodeApps/vouch/` (read-only).

**Wiring:**

- Dock plus already emits `openCreate` from [`AppBottomNav.vue`](app/components/shell/AppBottomNav.vue).
- [`app/layouts/app.vue`](app/layouts/app.vue) line 48 and [`AppDesktopHeader.vue`](app/components/shell/AppDesktopHeader.vue) `openCreate()` — replace `navigateTo('/queue')` with `openCreateSheet()`.
- Mount overlay in layout next to dock.

**New files:**

- `app/composables/useCreateSheet.ts` — `menuOpen`, later `uploadOpen`
- `app/components/create/CreateOverlay.vue` — `<AdaptiveOverlay v-model="menuOpen" title="New" size="full">`
- `app/components/create/CreateActionMenu.vue` — icon tile + label rows

**Rows (v1):**

| Item | Now |
| --- | --- |
| Upload footage | Reuse queue upload flow (presigned + `reels.createFromUpload`) |
| Paste a link | Disabled, lock |
| New project | Disabled until Slice 7 |

### Slice 1 — Reel editor route + shell

**Route:** `app/pages/(app)/reels/[reelId].vue` (Nuxt file routing). Middleware redirect: `/queue/:reelId` → `/reels/:reelId` in [`nuxt.config.ts`](nuxt.config.ts) `routeRules` or page middleware.

**Layout (Clippo-shaped):**

```
┌ header: back · Reel title · Last run · vN · Draft · Publish ─┐
├──────────────────┬───────────────────────────────────────────┤
│ Ask rail         │ light gray canvas                         │
│ (placeholder)    │   ┌─────────────┐                         │
│ composer stub    │   │ Preview     │  aspect-9/16            │
│                  │   │  player     │                         │
│                  │   └─────────────┘                         │
│                  │   scrubber + pin affordance               │
└──────────────────┴───────────────────────────────────────────┘
```

- Update [`useAppHeader.ts`](app/composables/useAppHeader.ts): back from `/reels/*` → `/`.
- Home + Queue links → `/reels/{id}`.
- Slim or remove pin sidebar from [`queue/[reelId].vue`](app/pages/(app)/queue/[reelId].vue) after migration.

### Slice 2 — Ask rail (client-only first)

- `app/components/reels/ReelAskRail.vue`
- `app/components/reels/ReelAskPinChip.vue`
- Pinia store `app/stores/reelAsk.ts` or composable `useReelAskStore(reelId)` — queued messages only until backend exists.
- `PinActionMenu @select` → append chip to Ask (no immediate tRPC pin save).

### Slice 3 — Playhead pin + anchored popover

- Pin button on scrubber / player chrome.
- `PinActionMenu` activator at playhead anchor (`v-menu` `target` or scrubber-adjacent).
- Selecting action closes menu and queues Ask message only.

### Slice 4 — Run + processing overlay

- Header CTA: **Run** (disabled when no open pins / wrong status).
- Player overlay: **Running signature** when `reel.status === 'processing'`.
- Wire to existing `$trpc` batch revision + Trigger task; rename UI copy Submit → Run, Approve → Publish.

### Slice 5 — SignatureBook content (white doc)

- Block list placeholder in [`SignatureBookDialog.vue`](app/components/shell/SignatureBookDialog.vue).
- Primary CTA: **Run signature** (opens create overlay / upload).

### Slice 6 — Data model + inheritance (backend)

- Prisma migrations: `projects`, `signature_books`, `reels.project_id`, `ask_threads`.
- `server/services/` — `resolveSignatureForRun.ts`
- Replace mock/incremental paths in reel services.

### Slice 7 — Projects on Home

- Replace placeholder project cards on [`index.vue`](app/pages/(app)/index.vue).
- Enable **New project** in create overlay.
- Project show → list of reels → editor.

### Out of scope (existing P0 backend)

VidIQ mapping, Trigger.dev orchestration details, R2 upload, taste-log persistence — unchanged from PRD; land after editor UX is dogfoodable.

---

## Part 3 — File map (by slice)

| Slice | Key files |
| --- | --- |
| PRD | [`Documentation/prd.md`](Documentation/prd.md) |
| Create plus | [`AdaptiveOverlay.vue`](app/components/adaptive/AdaptiveOverlay.vue), `CreateOverlay.vue`, `CreateActionMenu.vue`, `useCreateSheet.ts`, [`app/layouts/app.vue`](app/layouts/app.vue), [`AppDesktopHeader.vue`](app/components/shell/AppDesktopHeader.vue) |
| Route | `app/pages/(app)/reels/[reelId].vue`, `nuxt.config.ts` redirect |
| Editor | `ReelAskRail.vue`, `ReelPlayerStage.vue` |
| Pin flow | `PinActionMenu.vue`, `StageMenu.vue` — **player only** |
| Nav | [`index.vue`](app/pages/(app)/index.vue), [`queue/index.vue`](app/pages/(app)/queue/index.vue), [`useAppHeader.ts`](app/composables/useAppHeader.ts) |
| API | [`server/trpc/routers/reels.ts`](server/trpc/routers/reels.ts), [`server/trigger/`](server/trigger/) |

---

## Recommended execution order

1. **PRD** — sections 1A–1E (documentation-only, can land first).
2. **Slice 0** — StageMenu + PinActionMenu components.
3. **Slice 0.5** — plus → AdaptiveOverlay New, stop Queue jump.
4. **Slice 1** — reel editor shell + navigation.
5. **Slice 2–3** — Ask rail + playhead StageMenu wired together.
6. **Slice 4** — Run overlay + copy pass.
7. **Slice 5–7** — Signature blocks, models, projects.

```mermaid
gantt
  title Build order
  dateFormat YYYY-MM-DD
  section Docs
    PRD_sections :a1, 2026-08-20, 1d
  section PinMenu
    StageMenu_components :a0, after a1, 1d
  section Create
    Plus_AdaptiveOverlay :a15, after a0, 1d
  section Editor
    Reel_route_shell :a2, after a15, 2d
    Ask_rail :a3, after a2, 2d
    Playhead_StageMenu :a4, after a3, 1d
    Run_overlay :a5, after a4, 1d
  section Later
    Signature_blocks :a6, after a5, 3d
    Models_projects :a7, after a5, 5d
```
