# Cursor prompt: desktop review viewer + home (lighter, less dense)

Reference designs (open these side by side while working):
- `Evie Desktop Viewer.dc.html` (light) / `Evie Desktop Viewer Dark.dc.html` (dark)
- `Evie Home.dc.html` (light) / `Evie Home Dark.dc.html` (dark)
- Mobile reference for shared patterns: `Evie Mobile Viewer v2.dc.html`

---

## Prompt

We're restyling the desktop review page and home page to match the mobile player's spirit: fewer borders, bigger and calmer type, more air. Logic and data flow stay exactly as they are (notes queue, batch vs. send-now, agent handoff/waiting/working/reply states, versions, "Not fixed? Send it back"). This is a layout and styling pass, plus a few controls moving location. Do not change stores, API calls, or event names unless a control moved and needs rewiring.

Support both light and dark themes using our existing theme tokens. Keep existing primary blue `#0011ff` for the active send button and the play-icon hover fill only.

### 1. Review page shell
- Full-screen viewer: hide the left app icon rail on this route.
- Two columns: video area `1fr` + right panel `440px` (keep it resizable; keep our current resize handle logic).
- No full-width bottom scrubber/control bar anymore. Remove it.

### 2. Header (no border, no background band)
- Height ~68px, padding `0 16px 0 14px`, no bottom border.
- Left: `←` icon button (34px, transparent, hover subtle bg) → back to the project page (keep current back-navigation logic). Then `Projects` (13px, muted, clickable, same navigation) `/` then a slim button `Test Edits · V2 ⌄` (13px; title semibold, `· V2` muted). Button is 30px tall, 8px radius, transparent until hover. Clicking it opens the Versions tab in the right panel.
- Right: plain muted status text (13px), no chip/pill:
  - idle → version meta, e.g. `Codex · yesterday · 1:02`
  - waiting → `V3 · Waiting for Codex`
  - working → small spinner + `V3 · 1 of 3 done`
- Then `⋮` and `✕` buttons: 34×34, radius 9px, background barely off the page (`#f9f9f9` light / `#121212` dark), hover one step darker. No share/user icon button.
- When the right panel is hidden, show a notes button with the queued-note count next to `⋮` to reopen it.

### 3. ⋮ menu (dropdown, not modal)
Download {version} · Copy share link · Copy for agent · See info · (divider) · Delete (red).
- See info → opens the Info tab in the right panel.
- Delete → small confirm dialog: title `Confirm: Move video to trash`, body, `Cancel [ESC]` and red `Move to trash ↵`. Esc cancels, Enter confirms.

### 4. Video
- Centered, `height: 100%`, `aspect-ratio: 9/16`, radius 12px, padding around it `8px 40px 40px`.
- ALL controls live inside the frame:
  - top-right: speed (`1×`), mute, note-markers toggle; 34px transparent buttons, white icons.
  - center: our `andrsrxn:play` icon (outlined rounded triangle, drop shadow, scales to 0.84 and fills `#0011ff` on hover), shown only while paused.
  - bottom: time `0:04 / 1:02` left, fullscreen right; scrubber under it. Soft top and bottom gradients for legibility.
- Scrubber markers: queued (unsent) notes = yellow ring; sent notes = solid light dot. Clicking a marker seeks.
- Space toggles play.

### 5. Right panel
Background slightly off the page (`#fafafa` light / `#111111` dark), 1px left border.

**Top bar (60px, bottom border):** `›` hide-panel button on the left, then on the right four tabs in the SAME order as mobile: `Notes [n]` · `Versions` · `{agent logo} Codex` · `Info`. Tabs are 30px, radius 8px, 13px medium text; active tab gets a subtle filled bg. The count badge on Notes is the queued-note count.

**Notes tab (thread):** padding `20px 22px`, 22px gap between items.
- Day dividers: centered muted 12px label between hairlines.
- User notes: 20px avatar, name 13px semibold, meta 12px muted (`1 note on Original · sent`), then each note as `0:00` (12px muted, clickable to seek) + text 14px.
- Agent items: 16px logo, name 13px semibold, status 12px muted. Waiting state shows the explanation + `Copy and open Codex` button (32px, filled subtle). Working state shows per-note steps with spinner/check + an `Upload V3` step and a thin 2px yellow progress line. Reply shows a version row (cover with dark ring if currently playing, `V2`, `1:02 · 1 change · Latest`, `Play V2` / `Now playing`) and before→after thumbnails per change, plus `Not fixed? Send it back`.
- "Sending to Codex…" shimmer line while sending.

**Bottom of Notes tab:**
- Quick prompts: ONE line, horizontally scrollable, no wrap, with a fade mask on the right edge. Chips 30px, radius 8px, flat subtle bg.
- Next batch row (only if queue > 0), with a hairline above it: `Next batch · 1 note ⌃` (12px semibold) and a one-line preview under it; right side a dark pill `➤ 1` that sends the batch. Clicking the title expands the queued list with remove buttons.
- Composer: rounded 16px, subtle filled bg, two rows:
  - row 1: `× Timestamp: 0:04` chip (clearing it makes it a whole-reel note; then show `Whole reel · pin to 0:04`).
  - row 2: input (14px, placeholder `What should change here?`), then the send-mode icon button (stack icon for Batch, ⚡ for Send right away), then the round send/add button (grey until there's text, then `#0011ff`).
  - The send-mode icon opens a small dropdown ABOVE it: `Batch notes / Send them together` and `Send right away / Each note goes on its own`, check on the current one. No modal.

**Versions tab:** rows with cover (dark ring when playing), `V2  Codex  [Latest]` (green Latest tag), meta line prefixed with `Playing ·` when current. `⋯` per row opens a dropdown: Play / Download (with format hint) / Copy share link / Copy for agent / Delete version (red, hidden for the original).

**Codex (agent) tab:** replaces the old agent picker modal entirely.
- Section `SEND NOTES TO` (11px, tracked, muted): agent rows (32px logo tile, name 14px semibold, one-line description 12px muted, check on the active one, subtle bg on the active one).
- Section `WHEN TO SEND`: `Batch notes` / `Send right away` rows, same style. This is the same setting as the composer's send-mode dropdown; keep them in sync.

**Info tab:** label-over-value rows (label 12px muted, value 14px), a hairline divider before technical rows, and a `Copy for agent` button at the bottom.

### 6. Type scale + sizing (desktop)
- Header text 13px. Panel names 13px semibold, body 14px, meta 12px, section labels 11px tracked uppercase.
- Buttons: icon buttons 34px (header) / 30px (panel + composer); radius 8–9px. Visual size may be small but keep hit areas ≥ 32px.
- Lines: hairlines only (`#ececec` light / `#1f1f1f` dark). No boxed cards in the thread.
- Dropdowns: 12px radius, 6px padding, 1px ring + soft shadow; in dark use a raised `#141414` with `#262626` ring.

### 7. Home page
- Small greeting `Good afternoon, Darren` (20px semibold) with a `+ New project` button right.
- **Up next** row (only when something needs the user, max 3 cards): cover thumb, title (`Spring launch · V3 is ready`), one-line sub, one action (`Watch` / `Copy for Codex` / `Send`). Hide entirely when nothing needs action.
- Filter tabs with counts: All · Needs you · With agent · Posted.
- Grid of SMALL 9:16 covers (`repeat(auto-fill, minmax(176px, 1fr))`, gap `24px 18px`, radius 10px). Under each: name 13px semibold, one status line 12px with agent logo or a colored dot (e.g. `Claude: V3 is ready. Both notes fixed.`, `3 notes you haven't sent`, `Posted Thu 9:00`). Thin yellow progress bar along the bottom of the cover while an agent is working. Nothing else overlaid on covers.
- No floating bottom toolbar.
- Left icon rail stays (Projects, Agents, notifications, avatar). Avatar opens the workspace menu: Settings, Trash, Switch workspace (Personal ✓), Create workspace, Log out (red).
- New project dialog: keep current fields/logic, restyle to match (light surfaces, 10px radius inputs on subtle fill, `Next ⌘↵` turns blue once there's a name).

### Acceptance
- No regressions in note queueing, batch/send-now, agent switching, handoff copy, version switching, send-back.
- Light and dark both match the reference files.
- Nothing in the thread or header uses a boxed/bordered card.
