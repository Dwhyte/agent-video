# Reels list — build spec

Replaces the table at `app/pages/(app)/queue/index.vue`. Design reference: `Reel List.dc.html` in the design project.

**The premise:** a reel row is not a record with attributes, it is a state. The old table proved this — `Agent` was `—` on 9 of 9 rows and `Signature` was `Default` on 9 of 9, while the one live row (Ready to run) looked identical to the eight dead ones. Every row now leads with what the machine is doing, and columns that can't say anything are gone.

---

## 1. Where this sits in the flow

```
Reels list  ──drop footage──▶  Create sheet  ──▶  run theater (/reels/{id})  ──▶  editor  ──▶  publish
     ▲                                                                                            │
     └────────────────────────────────────── back in the list, now Published ─────────────────────┘
```

- This page is the landing surface. `resolveLandingRoute` should point here.
- Ingest starts here (drop zone at the top, `New reel` in the header) — both call `useCreateSheet().openUploadDialog()`.
- You can leave a running reel and come back; progress lives in the row, so the list is also the "where is it up to" surface.
- `Watch` on a working reel goes to `/reels/{id}` — the same run theater, joined mid-run.

## 2. Layout

```
┌─ app header (existing shell) ─────────────────────────────────────────────┐
│ mark · {crumb}  [• 2 running]            [list|posters] [search] [+ New]  │
├──────┬────────────────────────────────────────────────────────────────────┤
│ nav  │ ┌ projects ─┐ ┌ content ─────────────────────────────────────────┐ │
│ 56px │ │ All reels │ │ drop zone                                        │ │
│      │ │ project…  │ │ filter chips (scroll)            Newest first    │ │
│      │ │           │ │ GROUP HEADER  n                                  │ │
│      │ │ + New     │ │ rows… (or poster grid)                           │ │
│      │ └───────────┘ └──────────────────────────────────────────────────┘ │
└──────┴────────────────────────────────────────────────────────────────────┘
```

- Projects panel: 216px, `flex:none`. Content: fluid.
- Header breadcrumb keeps the existing pattern: `setAppHeader({ breadcrumbs: [{ label: 'Reels', count }] })`, but the label is the selected project (`All reels` by default).
- `• N running` chip in the header only renders when `N > 0`; the dot pulses.

## 3. Data

**Queries**
| Call | Use |
|---|---|
| `$trpc.reels.list.query()` | rows (`ReelSummary[]`) |
| `$trpc.projects.list.query()` | left panel + counts |

**Mutations**
| Call | Trigger |
|---|---|
| `reels.startFirstPass` | `Run` on a `uploaded` reel, `Retry` on `failed` |
| `reels.createFromUpload` | drop zone / New reel (via the create sheet) |
| `projects.create` | `New project` |

**Live updates** — keep exactly what the page does today:

- `useRealtimeStore()` + `workspaceRuns.applyBroadcast(payload)`; render `workspaceRuns.mergeReels(reels)`, never the raw query result.
- 15s poll fallback while `connectionStatus === 'disconnected'`.
- `useReelsRefresh()` tick → silent `loadReels({ silent: true })`.

### Fields we need that `ReelSummary` does not have yet

`ReelSummary` currently gives `id, name, status, projectId, projectName, projectIsSystem, latestVersionNumber, mediaUrl, createdAt, updatedAt, agentHeadline, signatureLabel`. The row design needs six more. None are cosmetic — each one is a line of copy that otherwise cannot render:

| Field                | Type               | Renders as                                     |
| -------------------- | ------------------ | ---------------------------------------------- |
| `sourceCount`        | `number`           | "6 sources in", "4 clips waiting"              |
| `captionedCount`     | `number \| null`   | "3 of 5 clips" during upload/captioning        |
| `durationSeconds`    | `number \| null`   | "0:28"                                         |
| `changeCount`        | `number \| null`   | "14 changes" (diff size of the last run)       |
| `publishedTo`        | `string \| null`   | "Published to Instagram"                       |
| `seenAt`             | `string \| null`   | unread dot — `status === 'ready' && !seenAt`   |
| `signatureOverrides` | `string[] \| null` | "Off the house book — pace calm for this reel" |

`seenAt` needs a `reels.markSeen` mutation (fire on row open / `Open`).
`signatureOverrides` is the per-reel deviation from the signature book — empty array when the reel ran the book unchanged (**render nothing** in that case; that's what kills the old `Default` column).

### Progress

`ReelRunBroadcastPayload` carries `phase` but no percentage. **Do not fake a percentage.** Derive it from the known phase order and render the bar as `index / total`:

```ts
const RUN_PHASES = [
  "watching_sources",
  "picking_takes",
  "writing_cut_list",
  "placing_captions",
  "timing_cut",
] as const;
const CAPTION_PHASES = [
  "reading_audio",
  "writing_captions",
  "naming_takes",
] as const;
```

The visible sentence is `agentHeadline` when present, the phase label otherwise.

## 4. State model

One status → one bucket → one sentence → one verb. Update `app/lib/reel-labels.ts` to this table and delete `reelAgentLabel` (it only ever produced `—`).

| `status`     | Bucket (chip) | State line                            | Meta                                      | Tone    | Action    |
| ------------ | ------------- | ------------------------------------- | ----------------------------------------- | ------- | --------- |
| `uploading`  | Working       | `Uploading · {phase}`                 | `{captionedCount} of {sourceCount} clips` | ink     | **Watch** |
| `processing` | Working       | `Running signature · {headline}`      | `{sourceCount} sources in`                | ink     | **Watch** |
| `ready`      | Done          | `Done · v{n}` (or `Done · first cut`) | `{changeCount} changes · {dur}`           | primary | **Open**  |
| `approved`   | Published     | `Published to {publishedTo}`          | `v{n} · {dur}`                            | muted   | **View**  |
| `uploaded`   | Ready to run  | `Ready to run`                        | `{sourceCount} clips waiting, never run`  | muted   | **Run**   |
| `failed`     | Failed        | `Run failed`                          | failure reason                            | error   | **Retry** |

Rules:

- `Done` is the "your reel is done" moment — primary colour, unread dot, filled dark button. It is the only state that gets emphasis; everything else is quiet.
- `Ready to run` is the shipped `uploaded` status. Distinct from `Done` — don't collapse them.
- Progress bar renders only for `uploading` / `processing`.
- Version tag (`v3`, `no run yet`) is hidden while working.

## 5. Row anatomy

```
[38×52 poster] Editing bottleneck · v3                              now  [Watch] [⋮]
               • Running signature · placing captions   6 sources in
               ▓▓▓▓▓▓▓▓▓▓░░░░░░░░░░░░░░░░
```

- Card: white, `1px solid --border`, 14px radius, soft shadow. `--primary-edge` border when there's an unread `Done`.
- Poster: 38×52, 8px radius, `mediaUrl` frame or ink fallback; dimmed with a centred glyph while working or failed.
- Name line: unread dot · name · version tag.
- State line: tone dot · state · `·` · meta (single line, ellipsis).
- Signature line (only when `signatureOverrides.length`): `Off the house book — pace calm for this reel`, where **house book** links to the signature book surface.
- Right: relative time, action button, `⋮` overflow.
- Whole row navigates to `/reels/{id}`; the action button `stopPropagation`s.

## 6. Posters view

Reuse `app/components/reels/ReelPosterGrid.vue` — do not rebuild it. It already gives the right card: `layout="wrap"`, 168px wide, `aspect-9/16`, `rounded-2xl`, ink fallback with `lucide:clapperboard`, bottom black-to-transparent gradient carrying title (13px/500 white) and run label (12px white/70), -2px hover lift, and a centred primary **Run** for reels that can't open yet (`reelCanOpenEditor === false`).

Additions needed for parity with the list:

- centred **Retry** for `failed` (same treatment as the existing Run branch),
- 3px progress edge along the poster bottom while working,
- unread dot top-right for `Done`,
- keep the grouping headers above each grid.

Toggle persists through the existing store: `usePageViewStore().viewFor('queue')` / `setView('queue', mode)`, modes `'list' | 'grid'` (localStorage `agentvideo:page-view`). `'grid'` is the posters view — keep the store's naming.

## 7. Grouping, filtering, sorting

- **Left panel** picks the project scope. `All reels` (default) + one row per project, each with a count and a pulsing dot when something inside it is working.
- **Grouping:** scope `All reels` → group by project. A specific project → group by bucket, ordered `Working → Done → Failed → Ready to run → Published`.
- **Chips:** `All reels, Working, Done, Published, Ready to run, Failed` with counts scoped to the current project. `Working` pulses; `Done` shows a primary dot when any is unread. Chips are `flex:none; white-space:nowrap` in a horizontally scrolling strip; the sort label sits **outside** that strip.
- **Sort:** newest first by `updatedAt`. Not user-configurable yet — the label is a statement.
- **Empty:** per-filter empty state ("No reels in this filter. Drop footage above to start one."), and a first-run state when the workspace has none.

## 8. Ingest

Always-present drop zone at the top of the content column:

- idle: "Drop footage to start a reel" / "Many clips in, one reel out — captions get written on the way."
- dragover: primary dashed border, "Drop to start a reel" / "Every clip lands in one reel."
- drop or click → create sheet with the files attached; the sheet keeps the locked copy **"5 clips → 1 reel"**.
- On create, navigate to `/reels/{id}` — the run theater, not back to the list.

## 9. Tokens

From `app/theme/tokens.ts` (light) — no new palette:

| Use                    | Token                      | Value                            |
| ---------------------- | -------------------------- | -------------------------------- |
| text                   | `--foreground`             | `#1a1a22`                        |
| secondary text         | `--muted-foreground`       | `#6b6b78`                        |
| borders                | `--border`                 | `#e7e7ec`                        |
| surfaces               | `--muted` / `--secondary`  | `#f2f2f5`                        |
| "Done", agent identity | `--primary`                | `#5b50e8`                        |
| unread border          | `--primary-edge`           | `#cfcbf6`                        |
| failure                | `--error` / `--error-edge` | `#dc4b4b` / `#f5d5d5`            |
| poster / dark chip     | dark `--card`              | `#17171e`                        |
| radius                 | `--radius`                 | `10px` (rows 14px, posters 16px) |

Colour is load-bearing, not decorative: ink for everything, primary only for the agent and the done moment, one red for failure.

## 10. Do not build

- The old columns — `Agent`, `Signature`, `Modified` as sortable table columns. They carried no information.
- A separate "uploads" or "videos" list. One upload = one reel; the reel is the object.
- Any grid/table hybrid, column config, or bulk-select toolbar.
- A second Run entry point per row. One verb per state, chosen by the state.

## 11. Acceptance

1. A reel moving `uploading → processing → ready` updates its row live (via broadcast, not refetch), and the header chip, project dot and chip counts follow.
2. Reloading mid-run shows the same progress and phase sentence — nothing is client-only.
3. `Ready to run` and `Failed` rows both show their verb in list **and** posters view.
4. A reel that ran the book unchanged shows no signature line; one with overrides shows them and links to the book.
5. Switching view persists across reload; switching project resets the chip to `All reels`.
6. Chips never compress or wrap; the sort label never clips at 900px width.
7. Every colour resolves to a token in `theme/tokens.ts`.
