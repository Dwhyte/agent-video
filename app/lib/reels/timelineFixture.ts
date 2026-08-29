export type TimelineEventKind = "cap" | "pic";

export type TimelineClip = {
  id: string;
  caption: string;
  meta: string;
  kind: "take" | "screen" | "still";
  file: string;
  caps: number;
  src: number;
  reason?: string;
};

export type TimelineEvent = {
  id: string;
  at: number;
  dur: number;
  kind: TimelineEventKind;
  text?: string;
  label?: string;
  x?: number;
  y?: number;
  w?: number;
  op?: number;
  fitted?: string;
};

export type TimelineSelKind = "cap" | "pic" | "shot" | "music";

export type TimelineToolDef = {
  k: string;
  label: string;
  icon: string;
  panel?: string;
  q?: number;
  act?: string;
};

export type TimelineKindDef = {
  tint: string;
  bg: string;
  block: string;
  dark: string;
  hand: string;
  lite: string;
  name: string;
};

export const TIMELINE_CLIPS: TimelineClip[] = [
  {
    id: "c3",
    caption: "the bottleneck is editing",
    meta: "Take 3 · 0:11",
    kind: "take",
    file: "IMG_4468.mov",
    caps: 5,
    src: 11,
  },
  {
    id: "c1",
    caption: "I can't live my life like that",
    meta: "Take 1 · 0:09",
    kind: "take",
    file: "IMG_4465.mov",
    caps: 4,
    src: 9.4,
  },
  {
    id: "c2",
    caption: "so we built the editor first",
    meta: "Take 2 · 0:10",
    kind: "take",
    file: "IMG_4466.mov",
    caps: 5,
    src: 10.2,
  },
  {
    id: "c4",
    caption: "the other hook",
    meta: "Take 4 · 0:12",
    kind: "take",
    file: "IMG_4471.mov",
    caps: 3,
    src: 12,
    reason: "Same line as take 3, weaker ending.",
  },
  {
    id: "sr",
    caption: "Screen recording — a run finishing",
    meta: "Screen · 0:22",
    kind: "screen",
    file: "screen-2026-08-24.mp4",
    caps: 2,
    src: 22,
    reason: "720p — softer than the takes.",
  },
  {
    id: "st",
    caption: "Desk still",
    meta: "Still",
    kind: "still",
    file: "desk-01.heic",
    caps: 0,
    src: 4,
    reason: "Used as overlay, not as a shot.",
  },
];

export const TIMELINE_THUMBS: Record<string, string> = {
  c3: "linear-gradient(170deg,#2a303d,#0e1116)",
  c1: "linear-gradient(170deg,#262c38,#0d1015)",
  c2: "linear-gradient(170deg,#2c323f,#101318)",
  c4: "linear-gradient(170deg,#242a35,#0c0f14)",
  sr: "linear-gradient(170deg,#2f2a44,#131120)",
  st: "linear-gradient(170deg,#3a3350,#171523)",
};

export const TIMELINE_LENS0: Record<string, number> = {
  c3: 10.4,
  c1: 9.4,
  c2: 10.2,
};

export const TIMELINE_ORDER0 = ["c3", "c1", "c2"] as const;

export const TIMELINE_EVENTS: TimelineEvent[] = [
  {
    id: "v1",
    at: 0.0,
    dur: 2.4,
    kind: "cap",
    text: "the bottleneck is editing",
    x: 50,
    y: 84,
  },
  {
    id: "v2",
    at: 2.4,
    dur: 1.9,
    kind: "pic",
    label: "Desk still",
    x: 74,
    y: 66,
    w: 118,
    op: 100,
  },
  {
    id: "v3",
    at: 4.3,
    dur: 2.6,
    kind: "cap",
    text: "I can't live my life like that",
    x: 50,
    y: 84,
  },
  {
    id: "v4",
    at: 6.9,
    dur: 1.6,
    kind: "pic",
    label: "Timeline screenshot",
    x: 50,
    y: 40,
    w: 170,
    op: 100,
  },
  {
    id: "v5",
    at: 8.5,
    dur: 2.2,
    kind: "cap",
    text: "four hours a reel",
    x: 50,
    y: 50,
  },
  {
    id: "v6",
    at: 10.7,
    dur: 2.4,
    kind: "cap",
    text: "the bottleneck was never the idea",
    x: 50,
    y: 84,
  },
  {
    id: "v7",
    at: 13.1,
    dur: 1.8,
    kind: "pic",
    label: "Run finishing",
    x: 70,
    y: 30,
    w: 126,
    op: 100,
  },
  {
    id: "v8",
    at: 14.9,
    dur: 2.1,
    kind: "cap",
    text: "so we built the editor first",
    x: 50,
    y: 84,
  },
  {
    id: "v9",
    at: 17.0,
    dur: 1.7,
    kind: "pic",
    label: "Cut list",
    x: 32,
    y: 62,
    w: 120,
    op: 100,
  },
  {
    id: "v10",
    at: 18.7,
    dur: 2.3,
    kind: "cap",
    text: "you keep the taste",
    x: 50,
    y: 26,
  },
  {
    id: "v11",
    at: 21.0,
    dur: 2.0,
    kind: "cap",
    text: "it keeps the busywork",
    x: 50,
    y: 26,
  },
  {
    id: "v12",
    at: 23.0,
    dur: 1.6,
    kind: "pic",
    label: "Publish tap",
    x: 50,
    y: 70,
    w: 136,
    op: 100,
  },
  {
    id: "v13",
    at: 24.6,
    dur: 2.6,
    kind: "cap",
    text: "five clips, one reel",
    x: 50,
    y: 84,
  },
  {
    id: "v14",
    at: 27.2,
    dur: 2.8,
    kind: "cap",
    text: "link in bio",
    x: 50,
    y: 50,
  },
];

export const TIMELINE_KIND: Record<TimelineSelKind, TimelineKindDef> = {
  cap: {
    tint: "#5b50e8",
    bg: "#efedfd",
    block: "#6f64f0",
    dark: "#6c6280",
    hand: "#b9aee0",
    lite: "#a9a1d6",
    name: "Captions",
  },
  pic: {
    tint: "#b26a00",
    bg: "#fdf2e3",
    block: "#c9821c",
    dark: "#7c6a4c",
    hand: "#e0c493",
    lite: "#d3b489",
    name: "Overlays",
  },
  shot: {
    tint: "#2563eb",
    bg: "#eaf1fe",
    block: "#3d78ef",
    dark: "#4a5b74",
    hand: "#a8c2e6",
    lite: "#9db4d6",
    name: "Shots",
  },
  music: {
    tint: "#b0407a",
    bg: "#fceaf2",
    block: "#c2578c",
    dark: "#755764",
    hand: "#e0acc3",
    lite: "#d3a0b6",
    name: "Sound",
  },
};

export const TIMELINE_SHORT_KIND: Record<TimelineSelKind, string> = {
  cap: "caption",
  pic: "overlay",
  shot: "shot in the cut",
  music: "music bed",
};

export const TIMELINE_LANE_ICONS: Record<
  "shot" | "cap" | "pic" | "music",
  string
> = {
  shot: "lucide:clapperboard",
  cap: "lucide:type",
  pic: "lucide:image",
  music: "lucide:music",
};

export const TIMELINE_TOOL_ICONS: Record<string, string> = {
  edit: "lucide:pencil",
  font: "lucide:a-large-small",
  color: "lucide:droplet",
  size: "lucide:move-diagonal-2",
  place: "lucide:align-center",
  dup: "lucide:copy",
  del: "lucide:trash-2",
  swap: "lucide:arrow-left-right",
  take: "lucide:repeat",
  trim: "lucide:scissors",
  speed: "lucide:gauge",
  effects: "lucide:sparkles",
  adjust: "lucide:sliders-horizontal",
  filter: "lucide:filter",
  vol: "lucide:volume-2",
  fade: "lucide:audio-lines",
  duck: "lucide:audio-lines",
  mute: "lucide:volume-x",
  beats: "lucide:music-2",
};

export const TIMELINE_TOOL_SETS: Record<TimelineSelKind, TimelineToolDef[]> = {
  cap: [
    { k: "edit", label: "Edit words", icon: "edit" },
    { k: "style", label: "Style", icon: "font", panel: "style" },
    { k: "color", label: "Colour", icon: "color", panel: "color" },
    { k: "size", label: "Size", icon: "size", panel: "capSize" },
    { k: "place", label: "Place", icon: "place", panel: "place" },
    { k: "dup", label: "Duplicate", icon: "dup" },
  ],
  pic: [
    { k: "swap", label: "Swap", icon: "swap", act: "Picture swapped" },
    { k: "size", label: "Size", icon: "size", panel: "picSize" },
    { k: "opacity", label: "Opacity", icon: "opacity", panel: "picOpacity" },
    { k: "place", label: "Place", icon: "place", panel: "place" },
  ],
  shot: [
    { k: "take", label: "Other take", icon: "take", panel: "take", q: 1 },
    {
      k: "trim",
      label: "Trim",
      icon: "trim",
      q: 1,
    },
    { k: "speed", label: "Speed", icon: "speed", panel: "speed", q: 1 },
    { k: "effects", label: "Effects", icon: "effects", q: 1 },
    { k: "adjust", label: "Adjust", icon: "adjust", panel: "exposure" },
    { k: "filter", label: "Filter", icon: "filter", panel: "filter" },
  ],
  music: [
    { k: "vol", label: "Volume", icon: "vol", panel: "vol" },
    { k: "fade", label: "Fade", icon: "fade", panel: "fade" },
    { k: "duck", label: "Ducking", icon: "duck", panel: "duck" },
    { k: "beats", label: "Cut to beats", icon: "beats", q: 1 },
    { k: "swap", label: "Swap track", icon: "swap", act: "Track swapped" },
    { k: "mute", label: "Mute", icon: "mute", act: "Track muted" },
  ],
};

export const TIMELINE_HOUSE_GAP = 2.1;
export const TIMELINE_MUSIC_LABEL = "Happy Birthday · Busy Signal";

export type TimelineTranscriptLine = {
  id: string;
  at: number;
  clip: string;
  text: string;
  cut?: boolean;
  why?: string;
};

export type TimelineJudgeBeat = {
  at: number;
  kind: string;
  lane: "shot" | "cap" | "pic" | "music";
  text: string;
};

export type TimelineFailureSource = {
  id: string;
  why: string;
};

export type TimelinePaceOption = {
  v: string;
  label: string;
  icon: string;
};

export const TIMELINE_TRANSCRIPT: TimelineTranscriptLine[] = [
  { id: "l1", at: 0.4, clip: "c3", text: "So the bottleneck is editing." },
  {
    id: "l2",
    at: 3.1,
    clip: "c3",
    text: "um, I mean — hold on",
    cut: true,
    why: "Dead air and a restart.",
  },
  { id: "l3", at: 4.2, clip: "c3", text: "Four hours for a thirty-second reel." },
  { id: "l4", at: 7.3, clip: "c3", text: "The bottleneck was never the idea." },
  { id: "l5", at: 10.2, clip: "c1", text: "I can't live my life like that." },
  {
    id: "l6",
    at: 12.9,
    clip: "c1",
    text: "you know? like, whatever",
    cut: true,
    why: "Filler after the line lands.",
  },
  { id: "l7", at: 14.1, clip: "c1", text: "So we built the editor first." },
  { id: "l8", at: 17.4, clip: "c1", text: "You keep the taste." },
  { id: "l9", at: 20.3, clip: "c2", text: "It keeps the busywork." },
  {
    id: "l10",
    at: 23.0,
    clip: "c2",
    text: "sorry — let me start that over",
    cut: true,
    why: "Restart before the good take.",
  },
  { id: "l11", at: 25.1, clip: "c2", text: "Five clips in, one reel out." },
  { id: "l12", at: 28.2, clip: "c2", text: "Link in bio." },
  { id: "m1", at: 0.0, clip: "c4", text: "The bottleneck is editing, right?" },
  { id: "m2", at: 2.8, clip: "c4", text: "Four hours a reel, every single time." },
  {
    id: "m3",
    at: 6.9,
    clip: "c4",
    text: "so, yeah. anyway.",
    cut: true,
    why: "Trails off — this is the weaker ending.",
  },
];

export const TIMELINE_JUDGE_BEATS: TimelineJudgeBeat[] = [
  {
    at: 0.6,
    kind: "Pick take",
    lane: "shot",
    text: 'Using take 3 — "the bottleneck is editing." Strongest ending.',
  },
  {
    at: 4.5,
    kind: "Pick take",
    lane: "shot",
    text: "Take 1 next. The admission earns the pivot.",
  },
  {
    at: 8.5,
    kind: "Trim",
    lane: "shot",
    text: "Cutting dead air and two restarts.",
  },
  {
    at: 12.5,
    kind: "Caption",
    lane: "cap",
    text: "Captioning at house pace — a change every ~2s.",
  },
  {
    at: 17.5,
    kind: "Add stills",
    lane: "pic",
    text: "Four stills under the claims. One still, one claim.",
  },
  {
    at: 22.0,
    kind: "Music",
    lane: "music",
    text: "Laying the bed and ducking it under the voice.",
  },
  {
    at: 26.5,
    kind: "Trim",
    lane: "cap",
    text: "Trimming the tail. End on the line, not the smile.",
  },
];

export const TIMELINE_FAILURE = {
  title: "The run stopped while generating clips.",
  line: "It read all six sources and picked its takes. Two files it could not cut from.",
  bad: [
    {
      id: "c4",
      why: "Variable frame rate — our reader can't seek it frame-accurately. The file is fine; our reader isn't.",
    },
    {
      id: "sr",
      why: "Transcribing timed out at 3:40 of 3:52. Without the words it can't caption or find the beat.",
    },
  ] satisfies TimelineFailureSource[],
};

export const TIMELINE_NO_LINES: Record<string, string> = {
  screen:
    "No spoken lines. Length is the editor's call — it holds it as long as the claim needs.",
  still: "A still has no lines. It sits under whatever is being said.",
};

export const TIMELINE_PACES: TimelinePaceOption[] = [
  { v: "House · ~2.1s", label: "House", icon: "lucide:home" },
  { v: "Fast · ~1.5s", label: "Fast", icon: "lucide:zap" },
  { v: "Slow · ~3.0s", label: "Slow", icon: "lucide:turtle" },
];

export const TIMELINE_REVEAL_WINDOWS = {
  shot: [0.02, 0.42] as const,
  cap: [0.38, 0.74] as const,
  pic: [0.56, 0.88] as const,
  music: [0.72, 0.84] as const,
};

export type EditorMode = "ready" | "running" | "failed";
export type RunKind = "judge" | "execute";

let activeClipRegistry: TimelineClip[] | null = null;

export function setActiveTimelineClips(clips: TimelineClip[]): void {
  activeClipRegistry = clips.length > 0 ? clips : null;
}

export function getTimelineClip(id: string): TimelineClip | undefined {
  const registry = activeClipRegistry ?? TIMELINE_CLIPS;

  return registry.find((clip) => clip.id === id);
}

export function getAllTimelineClips(): TimelineClip[] {
  return activeClipRegistry ?? TIMELINE_CLIPS;
}

export function computeTimelineTotal(
  order: string[],
  lens: Record<string, number>,
): number {
  return Math.max(
    6,
    order.reduce((total, id) => {
      const clip = getTimelineClip(id);
      return total + (lens[id] ?? clip?.src ?? 0);
    }, 0),
  );
}

export function computeShotStarts(
  order: string[],
  lens: Record<string, number>,
): number[] {
  let at = 0;

  return order.map((id) => {
    const start = at;
    const clip = getTimelineClip(id);
    at += lens[id] ?? clip?.src ?? 0;
    return start;
  });
}

export function createInitialTimelineState() {
  return {
    mode: "ready" as EditorMode,
    runKind: "judge" as RunKind,
    version: 2,
    order: [...TIMELINE_ORDER0] as string[],
    committed: [...TIMELINE_ORDER0] as string[],
    lens: { ...TIMELINE_LENS0 },
    baseLens: { ...TIMELINE_LENS0 },
    events: TIMELINE_EVENTS.map((event) => ({ ...event })),
    musicAt: 0,
    musicVol: 40,
    selId: "v6" as string | null,
    dropIdx: -1,
    ripple: null as string | null,
    tab: "script" as "script" | "unused",
    line: null as string | null,
    open: [] as string[],
    composer: "",
    pace: TIMELINE_PACES[0]?.v ?? "House · ~2.1s",
    failDrop: [] as string[],
    runTime: 0,
    pins: [] as Array<{
      id: number;
      tag: string;
      text: string;
      key?: string;
      book?: string;
      tail?: string;
      composer?: boolean;
      reset?: boolean;
    }>,
    nextPin: 1,
  };
}

export function linesForClip(clipId: string): TimelineTranscriptLine[] {
  return TIMELINE_TRANSCRIPT.filter((line) => line.clip === clipId);
}
