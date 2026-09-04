# Hypeness — approve-then-cut MVP

**Date:** 4 September 2026  
**Locked by:** Darren + Bernadette (this thread)  
**Product name:** Hypeness (domain already owned)  
**Linear:** [Hypeness project](https://linear.app/thelfactor/project/hypeness-f707a2666aa5)  
**Code:** this repo (`AgentVideo`)

This is the briefing to send someone who was not in the chat. It is the launch lock. Older docs in this folder (especially [locked-product.md](./locked-product.md) and the caption-first Cursor plan) describe an earlier product: pin menus, house cut / first-pass, chat as the only write path. **Do not build those for launch.**

---

## Conclusion (read this first)

**The product is a talking-head reel assembler, not a chat-about-video wrapper.**

Bernadette dumps **multiple takes** into one reel. The app transcribes them into one running script. **She approves / edits the words first.** Then she sets a **max duration** (e.g. cannot exceed 30s — not “make it exactly 30”). The app **assembles** a cut from the lines she kept. Then it **burns captions** from that speech and lets her **add titles** (text on screen) using her fonts and colors. Bake. Publish.

That assemble step is the hour she saves today in CapCut / Instagram Edits.

**Same writes, two doors.** Chat can run every launch step. Buttons are the same services with a label. If a step only exists in chat, it is not done. If she never opens the drawer, she still finishes a reel.

**Captions ≠ titles.**

| Word | Meaning |
|---|---|
| **Caption** | Burned speech from the transcript |
| **Text on screen / title** | Hook, title, list heading — her 2 fonts, 2 colors, placement |

We built `addCaption` first. That was the wrong noun. “Hello at the bottom” is `addText` on the overlay track.

**SignatureBook at launch** is her type kit (caption face + title fonts/colors/placement), not a novel about how she cuts. Hardcode the tokens for launch. Do not block on a SignatureBook editor.

**Do not auto-run a house cut / first-pass.** First-pass today just concatenates clips. The cut is `assembleFromSpeech` after Approve.

---

## Who and why

- **Darren** is building the app (Nuxt 4, Remotion player island, Trigger.dev, tRPC, Supabase).
- **Bernadette** makes short-form talking-head content. She is the design partner and the first user.
- Goal: an MVP that saves ~1 hour and lands closer to post-ready. Speed, crisp UX, no AI slop. Not a full editor rewrite.

Differentiation vs Claude / ChatGPT: those apps can already transcribe and summarize a video in chat. **We write a composition, show it live on a 9:16 canvas, and bake / publish.** Understand-on-upload (transcript, stills) is table stakes. The cut and the type on the frame are the product.

---

## The launch loop

1. **Upload** multiple takes into one reel *(already works).*
2. **Transcribe** all clips → one running script. Click a line to seek.
3. **Approve / edit the transcript.** Gate. No cut until the words are right.
4. Set **max duration** (soft cap, e.g. ≤ 30s).
5. **Assemble** — keep approved lines that fit under the cap. Picture windows (`inPoint` / `length`).
6. **Burn captions** from kept speech + house type.
7. **Add text** (titles) from the same type kit.
8. Watch 9:16 → bake → **Publish** *(bake / Publish already exist).*

Chat can run steps 2–7 because it calls those same functions. Buttons are the named path.

---

## Questions, answers, lock

### “I can tell chat to add a caption and it draws on the canvas?”

Yes — we shipped a live write. Chat called `addCaption`; Remotion drew text at a time and x/y. That proved **write composition → live 9:16**.

**Correction (Darren, same night):** those were **not captions**. They were **text overlays**. Captions are burned speech. Titles are `tracks.overlay` with `kind: 'text'`.

### “Claude already transcribes and grabs stills on upload. What’s our flow?”

Do the same **understand** job (transcript + stills) as table stakes. Then we diverge: approve the words, assemble a cut, burn type onto a real composition, bake. Chat-about-the-video is not the product.

### “What makes us not a Claude wrapper?”

We own the **edit**: composition JSON → live player → MP4. Claude does not publish her reel.

### “I did multiple takes. Can you stitch the transcripts and trim to a target length? That saves me an hour.” (Bernadette)

Yes — that **is** launch. One reel, many `SourceClip`s, one script, one assemble under a max duration.

**Refinement she locked next:** approve the transcript **before** the cut. Max time is a **ceiling**, not an exact length.

### “I don’t want vanilla captions. I want style, placement, color that can change.” (Bernadette)

Launch: her **caption face** + placement rhythm, and **2 title fonts + 2 colors** chosen by placement (e.g. gold when type is high). Not three locked presets. Not “pick from our taste packs.” Uploaded fonts + any hex later (SignatureBook editor, post-MVP).

Captions and titles are **separate** faces.

### “Is SignatureBook just captions and on-screen type rules?”

**For launch, yes.** Fonts, colors, placement. Optional default max duration. Cut habits (“drop ums, keep the CTA”) can be a second section later — as fields, not an essay.

In the app today, SignatureBook is an empty “house taste” block list that first-pass was supposed to read. Ignore that UI for launch.

### “How does chat play a role?” (Darren)

Chat is **not** the write path. The transcript + duration + buttons make the reel.

Darren then locked: **the user can still do every button thing in chat.** Dual path. Chat tools are aliases, not a parallel implementation. Chat must not skip Approve or start a house cut.

### Remotion-in-Vue vs HyperFrames (Darren)

Darren’s pain is the React island inside Vue (`PlayerViewWrapper` → `mountPlayer`). HyperFrames (HTML/GSAP) is a better **later** motion layer, not an MVP swap. Cheaper later option: Vue preview + Remotion bake-only. **Parked (post-MVP).** Do not rewrite the renderer to launch.

### Motion graphics / lists / GIFs so she doesn’t reimport to CapCut (Bernadette)

That’s more **`tracks.overlay` kinds** (list template, GIF from the bin) placed from the approved transcript — not a new renderer. Makes a reel more post-ready. **Parked (post-MVP).** Launch is assemble + captions + titles.

---

## Where we are

The **shell** of the loop exists. The **loop itself** does not.

| Step | Status | What’s actually there |
|---|---|---|
| Multi-take upload → one reel | **Done** | Upload dialog, `SourceClip`s, v1 = all clips end-to-end (`inPoint: 0`, full length) |
| Player + versions + bake + Publish | **Done** | Remotion island, stale bake, realtime version events |
| Chat + live “I added text” | **Partial, wrong noun** | `addCaption` writes **`tracks.caption`**. Titles should be **`tracks.overlay`**. |
| Transcribe | **Schema only** | `tracks.speech`, `SourceClip.transcript`. No STT job. Transcript tab is empty / read-only. |
| Approve / edit transcript | **Ops only** | `excludeSpeech` / `restoreSpeech` in `execute()`. No tRPC, no click-to-seek, no edit, no gate. |
| Max duration | **Missing** | Nothing on reel or composition. |
| Assemble | **Ops only** | `setWindow` exists. First-pass just concatenates clips. No “keep approved lines under the cap.” |
| Burn captions from speech | **Missing** | Caption track is freeform chat text. No `speechId` burn. Remotion: Inter, white, 3 presets. |
| Titles (`addText`) | **Missing** | Overlay kinds are `broll \| sticker \| still`. Overlay render is a glass card with `label`. |
| SignatureBook as type kit | **Not this** | Empty “house taste” blocks for first-pass. No fonts / hex / placement. |
| House cut / pins | **Leftover** | `runHouseCut` + `applyMappedPin` still on the agent. Not launch. |

Reel chrome today is **Publish**. The loop buttons do not exist. Chat tools are inspect / addCaption / house cut / pin — not the loop.

---

## Launch MVP (in / out)

**In — Bernadette can finish a reel**

1. Upload takes (already).
2. **Transcribe** all clips → `tracks.speech` (line-level timestamps are enough).
3. **Transcript tab:** click line → seek; edit wording; include / exclude.
4. **Approve transcript** (explicit gate). No assemble until she says the words are right.
5. **Max duration** (e.g. ≤30). Soft cap, not “make it exactly 30.”
6. **Assemble** → picture windows from included lines that fit under the cap.
7. **Burn captions** from included speech + a house type default.
8. **Add text** (title/hook) on overlay, same type kit.
9. Watch 9:16, bake, Publish.

Chat tools for **2–8** call those same functions. No second implementation.

**Out of launch** (do not block on these)

- Font upload / SignatureBook editor (hardcode her 2 fonts + 2 hex first)
- List / GIF / stickers
- Word-level karaoke / `@remotion/captions` polish
- House cut, pins, first-pass rewrite
- Vue preview vs Remotion split
- Chat-only “make it better”

Parked on Linear under [THE-143](https://linear.app/thelfactor/issue/THE-143).

---

## Fastest path

Build **one service per step**, then hang a button and a chat tool on it. Reuse composition ops; don’t invent a new document.

### 1. Understand (unblocks everything)

Trigger task: STT each `SourceClip` → write `tracks.speech` (`sourceClipId`, `start`/`end`, `text`, `included: true`). Groq Whisper is fine to ship; swap later.

**Button:** Transcribe. **Chat:** `transcribeReel`.  
Auto-run after upload if you want speed — still must not assemble.

### 2. Transcript is the editor

Wire the existing tab:

- Click → seek (`start`)
- Toggle include → `excludeSpeech` / `restoreSpeech` (already in `execute`)
- Inline edit `text`
- **Approve transcript** flag on the reel/version

**Buttons** on the tab. **Chat:** `setSpeechIncluded`, `editSpeechText`, `approveTranscript`.

Until `speechApproved`, Assemble is disabled (chat returns the same error).

### 3. Cap + assemble (the cut)

`maxDurationSeconds` on the reel (default 30).

`assembleFromSpeech({ reelId, maxDuration })`:

- Walk included lines in time order
- Keep a line only if its window still fits under the cap
- `setWindow` on picture (`inPoint` / `length` from speech)
- Drop / exclude the rest

**Button:** Assemble (needs approve + max). **Chat:** `assembleReel` (same).  
Do **not** call `startFirstPass` / `runHouseCut`.

### 4. Type on the canvas

Two writes, one style blob (constants for launch: caption face + 2 title fonts + 2 hex):

| Write | Track | Source |
|---|---|---|
| `burnCaptions` | `caption` + `speechId` | included speech |
| `addText` | `overlay` `kind: 'text'` | her words |

Rename the current tool: **`addCaption` → `addText`**, write overlay, not caption.

Remotion: render `kind: 'text'` as type (not the glass card). Captions stay on the caption track.

**Buttons:** Burn captions · Add text. **Chat:** `burnCaptions`, `addText`.

Drag you already have can stay on captions; titles can ship as x/y on the tool first.

### 5. Chat instructions = the loop

Replace “call `addCaption` / `runHouseCut`” with: transcribe → edit/approve speech → assemble → burn → addText. Hide or no-op `runHouseCut` and `applyMappedPin` so the model cannot skip the gate.

`inspectReel` may stay.

---

## What you already get to skip

You do **not** need a new composition schema. `speech`, `caption.speechId`, `inPoint`, `execute` ops, multi-file upload, player, versions, bake are in.

You **do** need: one STT task, four user-facing writes (`approve`, `assemble`, `burnCaptions`, `addText`), a max-duration field, overlay `kind: 'text'`, and chat tools that are aliases of those writes.

---

## Suggested build order (shortest calendar)

1. Transcribe → speech on the tab (click to seek)
2. Include / edit / **Approve**
3. Max duration + **Assemble** (this is the “hour saved”)
4. **Burn captions** + **Add text** (looks like her reel)
5. Point chat at 1–4; kill house-cut/pin from the agent

1–3 is a usable cut without pretty type. 4 is what makes her not re-do it in CapCut. 5 is dual-path, not a new product.

SignatureBook UI can wait until those constants feel right in the player. Don’t rebuild first-pass to get there.

---

## Linear tracker

Project: [Hypeness](https://linear.app/thelfactor/project/hypeness-f707a2666aa5)  
Start: [THE-144 — STT job writes `tracks.speech`](https://linear.app/thelfactor/issue/THE-144)

| Milestone | What ships | Issues |
|---|---|---|
| **M1 Understand** | STT → `tracks.speech`. Transcribe button + `transcribeReel` | [THE-138](https://linear.app/thelfactor/issue/THE-138) · [THE-144](https://linear.app/thelfactor/issue/THE-144) · [THE-145](https://linear.app/thelfactor/issue/THE-145) |
| **M2 Transcript gate** | Seek, edit, include/exclude, **Approve**. Assemble disabled until approved | [THE-139](https://linear.app/thelfactor/issue/THE-139) · [THE-146](https://linear.app/thelfactor/issue/THE-146) · [THE-147](https://linear.app/thelfactor/issue/THE-147) |
| **M3 Assemble** | `maxDuration` + `assembleFromSpeech`. Button + `assembleReel`. Not `runHouseCut` | [THE-140](https://linear.app/thelfactor/issue/THE-140) · [THE-148](https://linear.app/thelfactor/issue/THE-148) · [THE-149](https://linear.app/thelfactor/issue/THE-149) |
| **M4 Type on canvas** | `burnCaptions`, `addText` on overlay, hardcoded house fonts/hex | [THE-141](https://linear.app/thelfactor/issue/THE-141) · [THE-150](https://linear.app/thelfactor/issue/THE-150) · [THE-151](https://linear.app/thelfactor/issue/THE-151) · [THE-152](https://linear.app/thelfactor/issue/THE-152) |
| **M5 Chat = loop** | Agent tools = M1–M4 only. Kill house cut / pins | [THE-142](https://linear.app/thelfactor/issue/THE-142) · [THE-153](https://linear.app/thelfactor/issue/THE-153) |

Each write issue includes **both** the button and the chat tool.

---

## Type kit (launch constants)

Not a UI. Not three presets.

- **Titles (not captions):** her 2 fonts, 2 hex colors, rule by placement
- **Captions:** a separate face + default placement
- **Optional:** default max duration (30s)

Remotion can load Google Fonts for launch. Swap to uploaded files when SignatureBook exists.

---

## What we already decided not to do

- Do not treat chat as the only way to add text or start a cut.
- Do not auto first-pass on upload.
- Do not lock her into 3 caption presets.
- Do not rebuild the app on HyperFrames / Cutible / “cut as code.”
- Do not edit the old caption-first plan file and keep shipping it.
- VidIQ is not in the pipeline.
