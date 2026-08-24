# Agent Video — Claude Design brief

**Use this file as the primary paste for Claude Design.** Attach Home, Reels, reel editor (empty gutters), SignatureBook. Do not paste the raw PRD.

**Locked decisions:** [locked-product.md](./locked-product.md) (read that if this conflicts).  
**Date:** 2026-08-23 · **Stack:** Nuxt (this repo) · **PRD:** [prd.md](./prd.md)

Start at the **reel editor** (bin + pick-take + theater), then work back to create/import.

---

## Product

Agent Video is an agentic reel editor for solo creators who cannot spend hours in CapCut / Instagram **Edits**. The user is a **director**, not an editor.

**Many sources → one reel.** A session is 4 takes + a still, not one file and not seven output cards.

Internal testers only (two founders).

---

## User

Solo expert / founder. They can talk to camera. They will not operate a timeline. One reel already took hours by hand — “I can't live my life like that.” They find takes by **caption** (what was said), not by thumbnail.

---

## Goal

Get from a **bin of takes** to a published reel in minutes. Success: *I’m watching my editor cut this* — then I fix a word or the cut list without gambling another “make it better” pass.

---

## Three surfaces (do not add a fourth)

| Surface | Question | Design now? |
|---|---|---|
| **Bin** | Which clips, what order | **Yes.** In the cut / Not used. Caption-first. Unused cards carry a one-line **reason** (“same line, weaker ending”). |
| **Transcript of the cut** | When / how long (delete a sentence → clip shortens) | **Next.** Not this pass. Not a timeline. |
| **Canvas 9:16** | Where on the frame | **Yes.** 11b. |

B-roll/stills have no sentences — don’t fake a transcript.

**No timeline.** Roadmap is bin → transcript, not bin → tracks.

---

## The cut line

**Geometry on the frame = free.**  
**Anything that changes what plays = a Run** (Judge or Execute).

---

## Judge vs Execute (one button slot)

| | **Judge** | **Execute** |
|---|---|---|
| Label | **Run signature** / **Run** | **Apply cut list** |
| Agent | Chooses | Assembles **exactly** this list |
| When | First pass; pins with notes; Caption Edit rewrite | Take out / bring in / reorder / use other take |

Queue picks the verb. Execute must be **boring**. After Apply: **diff on the same bin rows**.

Tap **bring in** = add at **end**. Drop = that slot. “Let the editor place this” is a Judge note, not the default tap.

Copy: **take out / bring in** (not park/promote). Every drag has a tap.

Credits **only** on those spending buttons. No meter. Canvas Save and Publish stay quiet.

---

## First-pass theater

Stay on `/reels/{id}`. Agent performs **on the frame**: first beat is **pick take**, then cut / overlay / output captions. Right rail = **beats**, present tense.

Kill the dim “Running signature” spinner overlay. Kill **AI Chat** as a separate product.

---

## Layout

| Region | Role |
|---|---|
| **Center** | 9:16 stage. Hero. |
| **Right** | During run: **beats** only. After: **Ask**. **Never** changes shape because they tapped a caption. |
| **Bin** | One home: slim top of the rail **or** strip under the player. Not both. Not `/assets`. |
| **Left** | Quiet. |
| **On the object** | Always-dark floating toolbar (pin-menu language): text, font, color, size, **range as text** (`shows 0:07–0:11`). Scrubber highlights that span. Read-only duration. |

Selection **pauses** playback; playhead inside that layer’s range.

---

## Canvas 11b (free)

After v1, tap the stage:

- Caption → drag, resize, font, color, edit the string
- Picture layer → drag, resize

**Caption Edit** pin subtitle: *Change it now, free — or ask the editor, costs a Run.*  
**Use other take** is a **pin** (paid). Bin is the picker.

Overrides: placement/size/font/color **always** carry over after a Run (“Your caption placement carried over”). Words carry unless this Run rewrites captions or removes that clip. Warn **before** Run with **named casualties**, or don’t warn.

---

## Architecture out (bad first pass)

Bin is the spec. User takes out / brings in / reorders. Then **Apply cut list**.  
If they only have canvas + hope, they churn.

---

## Create

Multi-select. **“5 clips → 1 reel.”** Name the reel, pick project, optional prompt (Judge). Not seven reel cards.

---

## Vocabulary

| Meaning | Term |
|---|---|
| House taste | **SignatureBook** |
| First pass (Judge) | **Run signature** |
| Judge with pins/notes | **Run** |
| Structure-only rebuild | **Apply cut list** |
| Approve | **Publish** |
| In flight | **Running signature** |
| Ready | **Last run · vN** |

Live labels to retire: **AI Chat**, **Run Video** → **Run signature**. Nav **Reels** stays.

Pins: Trim, Retime/Speed, Caption Edit, Transition Swap, Add/Remove B-roll, **Use other take**.

Two caption systems: **source** = identity in the bin (read-only); **output** = on the cut (canvas).

---

## Tokens (Agent Video only)

Source: `app/assets/css/tokens/`. No Vouch leftovers (seo, aeo, source-chatgpt, category-*).

| Role | Light | Dark |
|---|---|---|
| Primary | `#5b50e8` | `#6e63ec` |
| Canvas | `#fcfcfd` | `#0f0f14` |
| Raised | `#ffffff` | `#17171e` |
| Ink | `#1a1a22` | `#ececef` |
| Muted text | `#565662` | `#b0b0ba` |
| Border | `#e7e7ec` | `rgb(255 255 255 / 0.09)` |
| Font | Inter | Inter |
| Radius | 10px base | |

SignatureBook = white paper theme, not app tokens. Pin / object toolbars = always-dark.

---

## Do not design

- A timeline (primary or “optional” this pass)
- Spinner overlay as the run UI
- AI Chat drawer as the editor
- Inspector in the 320px rail
- Second assembly strip
- Project = the edit session
- Credits dashboard
- Any-font / any-hex studio
- VidIQ/SEO analytics chrome

---

## How this relates to the old brief

Aug 19 Clippo (Ask left / player right / one file / quiet overlay) is **superseded**.  
One-file first pass is **superseded**.  
VidIQ mapping is engineering, not this paste.
