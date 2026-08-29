# Agentic composition flow

**Status:** working architecture note · **Date:** 2026-08-28  
**Companion to:** [prd.md](./prd.md)

This is how Agent Video turns SignatureBook rules + footage + pins into an actual reel. Nuxt + tRPC own the domain. Trigger owns jobs. The LLM decides _what_ the edit is. Remotion executes that decision on frames.

## Three jobs

| Role              | What it is                                                       | What it cannot do                       |
| ----------------- | ---------------------------------------------------------------- | --------------------------------------- |
| **SignatureBook** | Standing orders: pacing, caption look, cut habits, overlay style | Watch the tape or move pixels           |
| **LLM**           | Director: reads evidence + book + pins, then calls tools         | Encode video, trim frames, draw GIFs    |
| **Remotion**      | Hands: applies a JSON shot list to actual frames                 | Taste, judgment, “this bit is rambling” |

Nuxt + tRPC + Trigger sit around all three: Prisma stores the shot list, the editor shows it, `render-reel-version` bakes the MP4, Soketi reports “Running signature.”

The model never “uses Remotion” as a brain. It emits **function calls** whose arguments _are_ Remotion `inputProps`. If the JSON is wrong, Remotion will faithfully render the wrong edit.

## End-to-end flow

```
Upload raw footage (R2 / local)
        │
        ▼
Analyzers (transcript, silence, duration) — later
        │
        ▼
LLM + SignatureBook ──function calls──► composition JSON (schema 1)
        │
        ├─► Remotion Player in ReelPlayerStage (live preview)
        │
        ▼
User pins in Ask  →  Run
        │
        ▼
Pin mapper (deterministic tags) + LLM (notes only)
        │
        ▼
Patched composition on Version N+1
        │
        ├─► Player updates immediately
        │
        ▼
Trigger: render-reel-version → in-process renderMedia → MP4 on R2
        │
        ▼
Publish uses the baked file
```

Preview never encodes. **Bake on Publish** (not every Run).

## Composition JSON is the source of truth

A Version stores:

- `composition` — JSON `inputProps` for Remotion (schema 1 tracks)
- `mediaKey` — last successful MP4 (render artifact, not the edit)
- `renderStale` — MP4 is behind the current JSON

`serializeReelDetail` hydrates clip URLs at read time (ids in DB, signed URLs in `remotionInputProps`). `ReelPlayerStage` hosts a Remotion Player island. Product chrome stays Vue.

Same JSON goes to `render-reel-version` (in-process `renderMedia`; Lambda optional if env is set).

### Track model (schema 1)

Stored in Postgres as seconds-based items. Remotion adapter converts to frames at the boundary.

| Track | Typical items | Remotion primitive |
| ----- | ------------- | ------------------ |
| `picture` | Source clip windows (`sourceClipId`, `length`) | `<Sequence>` + `<Video>` |
| `caption` | Timed transcript tokens | styled text |
| `overlay` | Stills, GIFs, stickers | layout box + label |
| `audio` | Music bed | audio track |

Overlay/GIF/text/freeze stay **later** tools on the same tracks.

## Pin tags → mapper

Tags (`trim`, `retime_speed`, `caption_edit`, `transition_swap`, `add_broll`, `remove_broll`) map deterministically via `mapPin` in `server/services/reels/composition/`. Notes may invoke richer tools later. Taste log stores `resultingCompositionPatch`.

## Nuxt orchestration

- **Publish** → tRPC `approveReel` → Trigger `render-reel-version` (async; Soketi on success)
- **Run** → tRPC `submitRevisionBatch` → Trigger `revise-from-pins` (no encode)
- Pin mapper: `server/services/reels/composition/pinMapper.ts`
- Remotion island: `app/remotion/` — React plugin scoped to `*.tsx`; disable `oxc.jsx.refresh` for Vue SFCs
- Bake runs **in-process** in Trigger (`bundle` + `renderMedia`). Do not shell out to PHP.

## Related

- [prd.md](./prd.md)
- [stack.md](./stack.md)
- Remotion in Vue: https://www.remotion.dev/docs/vue
