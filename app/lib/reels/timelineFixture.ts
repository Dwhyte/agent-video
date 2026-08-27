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

export function getTimelineClip(id: string): TimelineClip | undefined {
  return TIMELINE_CLIPS.find((clip) => clip.id === id);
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
    pins: [] as Array<{
      id: number;
      tag: string;
      text: string;
      key?: string;
    }>,
    nextPin: 1,
  };
}
