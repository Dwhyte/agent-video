# Locked product — 2026-08-23

**Audience:** Darren (build in this repo).  
**Locked with:** Bernadette (real Edits workflow) + Claude Design + Cursor.  
**Stack:** Node — [stack.md](./stack.md).

If something feels “more complete” (timeline, AI Chat, seven reels in a project), check this file first.

---

## One sentence

**Many sources → one reel.** The agent cuts the session. The human finishes structure in the **bin**, time later in a **transcript**, space on the **canvas**. Geometry is free. Anything that changes **what plays** is a Run — **Judge** or **Execute**.

Instagram **Edits** is the session we fill: dump takes, find them by caption, pick, assemble, dress, tap the frame to fix a word or move a title. We do **not** rebuild their timeline.

**Reel owns the bin. Project = shelf of outputs.**  
Seven uploads into a project = seven posts. Wrong.

---

## What the app is today (this repo)

Shipped: Nuxt chrome, Home, Reels `/queue`, **one file → one reel → stub Trigger first pass**, Soketi headlines, 9:16 player + pin dock, Ask store, empty **AI Chat**, SignatureBook stub.

Neither this repo nor the Laravel port has the bin, Judge/Execute, or canvas 11b.

---

## Three surfaces (same cut, three grains)

| Surface | Question | User already knows | This week? |
|---|---|---|---|
| **Bin** | Which clips, what order | A list | **Yes** |
| **Transcript of the cut** | When / how long | Editing text (delete a sentence → clip shortens) | **Next** — not a timeline |
| **Canvas (9:16)** | Where on the frame | Tap the thing | **Yes** (11b) |

A bin row is a group of transcript sentences. B-roll / stills have no sentences — duration later; don’t fake a transcript.

**No timeline in the roadmap** unless stills prove we need a length control. Optional track is not MVP and not the architecture out.

---

## The cut line (credits)

**Geometry on the frame = free** (move, resize, font, color, typo on output text).  
**Anything that changes what plays = a Run.**

Not “manual vs AI.”

| Action | Meter |
|---|---|
| **Run signature** / **Run** (Judge) | Credits |
| **Apply cut list** (Execute) | Credits — cheaper, boring, predictable |
| Canvas save / Publish | **Nothing** — no meter, no dashboard |
| Credits copy | **Only** on the spending buttons |

---

## Judge vs Execute

A bad first pass that can only be fixed by another *judging* Run is a slot machine.

| | **Judge** | **Execute** |
|---|---|---|
| **Button** | **Run signature** (first) or **Run** | **Apply cut list** |
| **Agent** | Chooses | Assembles **exactly** this list / these clips |
| **When** | First pass; pins **with notes**; “make it punchier”; Caption Edit (rewrite) | Take out / bring in / reorder; Use other take; (later) transcript deletes |
| **Must be** | Taste | **Boring** — no re-pick, no surprise captions, no new taste |

**One button slot.** Queue picks the verb: only structure chips → **Apply cut list**. Any judgment or note → **Run**.

Tap **bring in** = add at **end** (or after the selected row). Drop onto the list = that slot. “Let the editor place this” = a **Run** with a note — not the default tap.

---

## First-pass theater

User stays on `/reels/{id}`. No dim spinner as the product.

Agent **performs on the 9:16**: pick take, cut, overlay, output captions. Right rail = **beats** (present tense, synced). First beat is **pick take**, not trim.

**Unused** cards keep a one-line **reason**: *“Same line, weaker ending.”* Silent reject reads as sloppy.

Kill **AI Chat** as a second product. Chat only queues the **next Judge Run**.

---

## After v1 — architecture is wrong

Wrong takes, wrong order, missing clip — **not** canvas, **not** “Run signature again and hope.”

Bin, **caption-first**:

- **In the cut** (ordered)
- **Not used** (each with the agent’s reason)

User: **take out / bring in / reorder / replace** (drop unused onto used = use other take).  
Every drag has a **tap**. Plan queues as chips. Then **Apply cut list**.

After Apply: **diff on the same rows** (asked → landed).

Pre-Run warning is a **named list**, or don’t warn:  
*“2 captions belong to clips you removed — their text will be rewritten. Your placement carries over.”*

---

## Canvas 11b (last 10%, free)

Tap the **stage**.

- **Caption:** drag, resize, font, color, edit the string
- **Picture layer** (A-roll / b-roll): drag, resize

**Floating toolbar** on the selected object (always-dark, pin-menu language). **Rail does not change shape** when they tap a caption.  
Toolbar shows range as **text** (`shows 0:07–0:11`); scrubber **highlights** that span. Read, don’t edit duration.  
**Selection pauses** playback; playhead inside that range.

**Caption Edit pin subtitle:** *Change it now, free — or ask the editor, costs a Run.*  
**Use other take** stays a **pin** (paid). Bin is the picker.

| Change | After Judge / Execute |
|---|---|
| Position, size, font, color, clip transform | **Always reapply.** “Your caption placement carried over.” |
| The **words** | Keep unless this Run rewrites captions or removes/swaps that clip |

Font/color = short lists (house + 2–3 fonts; white/black/purple + a few accents). Not a design studio.

---

## Right rail (only two jobs)

- During a run: **beats**
- After: **Ask** (queued pins + composer)

**Bin:** one home — slim **top of the rail** *or* strip under the player. **Not both.** Not an inspector. Not `/assets`.  
No selection properties in the 320px. No second assembly strip.

---

## Create / ingest

One dialog: name the reel, pick project, **multi-select** files. Copy: **“5 clips → 1 reel.”** Optional prompt = Judge direction for first pass.

---

## Pin vocabulary

Required action + optional note:

- Trim
- Retime / Speed
- Caption Edit *(rewrite / restyle — not a typo)*
- Transition Swap
- Add B-roll
- Remove B-roll
- **Use other take** *(paid; bin is the picker)*

---

## Do not build

- Timeline / magnetic tracks / in-out handles on a scrubber
- Project-as-edit-session
- Discovery, Assets product, SignatureBook editor this week
- VidIQ / Opus / Reap as the compose backend
- Remotion, Konva+FFmpeg, default CE.SDK / Shotstack **timeline UI**
- Credits dashboard
- Transcript trim **this week**
- Open-ended chat as the only way to recut

---

## If you drift

| Impulse | Do this instead |
|---|---|
| “We need a timeline” | Bin now; transcript later |
| “Just upload 7 reels” | One reel, many sources |
| “AI Chat is the editor” | Ask queues a **Judge** Run |
| “Every change is a Run” | Canvas is free |
| “Apply should make it better” | Execute stays boring |
| “Bring in — let the agent place it” | Append at end |

---

## Five days (direct; don’t spec new surfaces at 3pm)

| Day | Done when |
|---|---|
| **1** | Claude screens from [claude-design-brief.md](./claude-design-brief.md). Lock Prisma `SourceClip`. |
| **2** | 4 files in → **1** reel card on Reels. |
| **3** | Bin on editor: captions + unused **reasons**. |
| **4** | Theater = pick-take, not spinner. Apply cut list is boring. |
| **5** | Real multi-take dump. Canvas 11b if the engine is in. Diff after Apply. Publish can stay mock. |

**Slip:** fancy STT → real MP4 → 11b if license isn’t signed (still **design** it).  
**Never slip:** multi-file, caption-on-source, Judge vs Execute, unused **reason**, Apply vs Run.
