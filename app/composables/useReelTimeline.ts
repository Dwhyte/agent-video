import { formatTimestamp } from "~/lib/mediaUpload";
import {
  getAllTimelineClips,
  setActiveTimelineClips,
  TIMELINE_FAILURE,
  TIMELINE_HOUSE_GAP,
  TIMELINE_JUDGE_BEATS,
  TIMELINE_KIND,
  TIMELINE_LANE_ICONS,
  TIMELINE_MUSIC_LABEL,
  TIMELINE_PACES,
  TIMELINE_REVEAL_WINDOWS,
  TIMELINE_SHORT_KIND,
  TIMELINE_THUMBS,
  TIMELINE_TOOL_ICONS,
  TIMELINE_TOOL_SETS,
  TIMELINE_TRANSCRIPT,
  computeShotStarts,
  computeTimelineTotal,
  createInitialTimelineState,
  getTimelineClip,
  linesForClip,
  type RunKind,
  type TimelineEvent,
  type TimelineSelKind,
  type TimelineTranscriptLine,
} from "~/lib/reels/timelineFixture";
import { timelineClipsFromSources } from "~/lib/reels/sourceClipTimeline";
import type { ReelSourceClip } from "~/types/reel";
import {
  TIMELINE_GUTTER,
  TIMELINE_LANE_HEIGHTS,
  buildTimelineTicks,
  computeChangeGap,
  computeKindCadence,
  createTimelineGeometry,
  fitLaneLabels,
  type TimelineGeometry,
} from "~/lib/reels/timelineGeometry";

export type TimelineToolView = {
  k: string;
  label: string;
  lucideIcon: string;
  queued: boolean;
  act?: string;
  q?: number;
  panel?: string;
};

export type TimelineBlockModel = {
  id: string;
  kind: "shot" | "cap" | "pic" | "music";
  at: number;
  len: number;
  label: string;
  fitted: string;
  title: string;
  num: string;
  chipText: string;
  thumb?: string;
  selected: boolean;
  trimLeft: boolean;
  trimRight: boolean;
  showLabel: boolean;
  showChip: boolean;
  showTile: boolean;
  showWave: boolean;
  wrapFits: boolean;
  oneLine: boolean;
  visible: boolean;
  glow: boolean;
};

export type TimelineLaneModel = {
  k: "shot" | "cap" | "pic" | "music";
  name: string;
  count: string;
  height: number;
  icon: string;
  color: string;
  sub: string;
  subTitle: string;
  warn: boolean;
  items: TimelineBlockModel[];
  emptyText: string;
  activeDuringRun: boolean;
};

export type TimelineDragKind =
  | "evmove"
  | "evtrimL"
  | "evtrimR"
  | "musicmove"
  | "shottrim"
  | "shotmove";

export type TimelineQueueItem = {
  id: number;
  tag: string;
  text: string;
  book?: string;
  tail?: string;
  composer?: boolean;
  reset?: boolean;
  pin?: number;
};

export type TimelineRunSource = {
  id: string;
  name: string;
  status: string;
  inCut: boolean;
  done: boolean;
  active: boolean;
  thumb: string;
};

export type TimelineScriptLineView = TimelineTranscriptLine & {
  cid: string;
  shotLabel: string;
  isFirstInShot: boolean;
};

type TimelineDragState = {
  kind: TimelineDragKind;
  id: string;
  sx: number;
  oat: number;
  odur: number;
  olen: number;
};

type UseReelTimelineOptions = {
  reelStatus: Ref<string | undefined>;
  sourceClips?: Ref<ReelSourceClip[]>;
  composition?: Ref<Record<string, unknown> | null | undefined>;
  currentTime: Ref<number>;
  onSeek: (seconds: number) => void;
  onTogglePlay: () => void;
  onRunPlayingChange?: (playing: boolean) => void;
};

function revealAt(
  kind: keyof typeof TIMELINE_REVEAL_WINDOWS,
  idx: number,
  count: number,
  totalDur: number,
): number {
  const window = TIMELINE_REVEAL_WINDOWS[kind];
  return (
    (window[0] + (window[1] - window[0]) * ((idx + 0.85) / Math.max(1, count))) *
    totalDur
  );
}

function blockShown(
  kind: keyof typeof TIMELINE_REVEAL_WINDOWS,
  idx: number,
  count: number,
  runT: number,
  totalDur: number,
  running: boolean,
): boolean {
  return !running || runT >= revealAt(kind, idx, count, totalDur);
}

function blockGlows(
  kind: keyof typeof TIMELINE_REVEAL_WINDOWS,
  idx: number,
  count: number,
  runT: number,
  totalDur: number,
  running: boolean,
): boolean {
  if (!running) {
    return false;
  }

  const at = revealAt(kind, idx, count, totalDur);
  return runT >= at && runT - at < Math.max(0.7, totalDur * 0.055);
}

export function useReelTimeline(options: UseReelTimelineOptions) {
  const { showSnackbar } = useSnackbar();

  const state = reactive(createInitialTimelineState());
  const tlWidth = ref(760);
  const drag = ref<TimelineDragState | null>(null);
  const panel = ref<string | null>(null);
  let rippleTimer: ReturnType<typeof setTimeout> | null = null;
  let runStart = 0;
  let runDur = 30_000;
  let runTimer: ReturnType<typeof setTimeout> | null = null;
  let rafId: number | null = null;

  const isRunning = computed(() => state.mode === "running");
  const isFailed = computed(() => state.mode === "failed");
  const isEditing = computed(
    () => state.mode === "ready" && options.reelStatus.value !== "failed",
  );

  const total = computed(() => computeTimelineTotal(state.order, state.lens));
  const starts = computed(() => computeShotStarts(state.order, state.lens));
  const runTime = computed(() =>
    isRunning.value ? state.runTime : options.currentTime.value,
  );

  const geometry = computed<TimelineGeometry>(() =>
    createTimelineGeometry(tlWidth.value, total.value),
  );

  const ticks = computed(() =>
    buildTimelineTicks(total.value, geometry.value.x, formatTimestamp),
  );

  const selEvent = computed(() =>
    state.events.find((event) => event.id === state.selId),
  );

  const selKind = computed((): TimelineSelKind | null => {
    if (isRunning.value) {
      return null;
    }

    if (state.selId === "music") {
      return "music";
    }

    if (state.selId === "shot") {
      return "shot";
    }

    if (selEvent.value?.kind === "cap") {
      return "cap";
    }

    if (selEvent.value?.kind === "pic") {
      return "pic";
    }

    return null;
  });

  const shotIndex = computed(() => {
    const time = options.currentTime.value;
    const idx = state.order.findIndex((id, index) => {
      const start = starts.value[index] ?? 0;
      const len = state.lens[id] ?? 0;

      return time >= start && time < start + len;
    });

    return Math.max(0, idx);
  });

  const structural = computed(
    () =>
      state.order.length !== state.committed.length ||
      state.order.some((id, index) => state.committed[index] !== id),
  );

  const judgment = computed(
    () => state.pins.length > 0 || state.composer.trim().length > 0,
  );

  const selectionMeta = computed(() => {
    const kind = selKind.value;

    if (kind === "cap" && selEvent.value?.text) {
      return {
        name: `"${selEvent.value.text}" · ${formatTimestamp(selEvent.value.at)}`,
        kindLabel: TIMELINE_SHORT_KIND.cap,
        icon: TIMELINE_LANE_ICONS.cap,
      };
    }

    if (kind === "pic" && selEvent.value?.label) {
      return {
        name: `${selEvent.value.label} · ${formatTimestamp(selEvent.value.at)}`,
        kindLabel: TIMELINE_SHORT_KIND.pic,
        icon: TIMELINE_LANE_ICONS.pic,
      };
    }

    if (kind === "shot") {
      const clipId = state.order[shotIndex.value];
      const clip = clipId ? getTimelineClip(clipId) : undefined;

      return {
        name: `Shot ${shotIndex.value + 1} · ${clip?.meta.split(" · ")[0] ?? ""}`,
        kindLabel: TIMELINE_SHORT_KIND.shot,
        icon: TIMELINE_LANE_ICONS.shot,
      };
    }

    if (kind === "music") {
      return {
        name: "Happy Birthday",
        kindLabel: TIMELINE_SHORT_KIND.music,
        icon: TIMELINE_LANE_ICONS.music,
      };
    }

    return {
      name: "Nothing selected — click the frame or a block",
      kindLabel: "",
      icon: "",
    };
  });

  const captionCount = computed(
    () => state.events.filter((event) => event.kind === "cap").length,
  );

  const beats = computed(() => {
    const t = total.value;

    if (state.runKind === "execute") {
      return [
        {
          at: 0.5,
          kind: "Assemble",
          lane: "shot" as const,
          text: "Applying your cut list. No new choices.",
        },
        ...state.order.map((id, index) => ({
          at: 2 + index * (t / (state.order.length + 1)),
          kind: "Place",
          lane: "shot" as const,
          text: `Placing ${index + 1} · ${getTimelineClip(id)?.caption ?? ""}`,
        })),
        {
          at: t - 3,
          kind: "Glue",
          lane: "cap" as const,
          text: "Re-gluing transitions and caption timing.",
        },
      ];
    }

    return TIMELINE_JUDGE_BEATS.map((beat) => ({
      ...beat,
      at: (beat.at / 30) * t,
    }));
  });

  const currentBeat = computed(() => {
    if (!isRunning.value) {
      return null;
    }

    let beatIdx = -1;

    for (let index = 0; index < beats.value.length; index++) {
      if (runTime.value >= (beats.value[index]?.at ?? 0)) {
        beatIdx = index;
      }
    }

    return beatIdx >= 0 ? (beats.value[beatIdx] ?? null) : null;
  });

  const activeLane = computed(() => currentBeat.value?.lane ?? null);

  watch(selKind, () => {
    panel.value = null;
  });

  const tools = computed((): TimelineToolView[] => {
    if (!selKind.value) {
      return [];
    }

    return TIMELINE_TOOL_SETS[selKind.value].map((tool) => ({
      ...tool,
      lucideIcon: TIMELINE_TOOL_ICONS[tool.icon] ?? "lucide:circle",
      queued: Boolean(tool.q),
    }));
  });

  const deleteHint = computed(() => {
    if (selKind.value === "music") {
      return "";
    }

    if (selKind.value === "shot") {
      return "⌫ takes it out";
    }

    if (selKind.value) {
      return "⌫ deletes";
    }

    return "";
  });

  const changeGap = computed(() => computeChangeGap(state.events));
  const offHouse = computed(
    () =>
      changeGap.value > 0 &&
      Math.abs(changeGap.value - TIMELINE_HOUSE_GAP) > 0.45,
  );

  const scriptLines = computed((): TimelineScriptLineView[] => {
    const lines = state.committed.flatMap((clipId) =>
      TIMELINE_TRANSCRIPT.filter((line) => line.clip === clipId).map(
        (line) => ({ ...line, cid: clipId }),
      ),
    );

    return lines.map((line, index) => {
      const prev = lines[index - 1];
      const shotIdx = state.committed.indexOf(line.cid);
      const take = getTimelineClip(line.cid)?.meta.split(" · ")[0] ?? "";

      return {
        ...line,
        shotLabel: `Shot ${shotIdx + 1} · ${take}`,
        isFirstInShot: !prev || prev.cid !== line.cid,
      };
    });
  });

  const scriptMeta = computed(() => {
    const words = scriptLines.value
      .filter((line) => !line.cut)
      .reduce(
        (count, line) => count + line.text.split(/\s+/).filter(Boolean).length,
        0,
      );

    return `${state.committed.length} shots · ${words} words · ${formatTimestamp(total.value)}`;
  });

  const unusedClips = computed(() =>
    getAllTimelineClips().filter((clip) => !state.order.includes(clip.id)),
  );

  const unusedCount = computed(() => unusedClips.value.length);

  const queue = computed((): TimelineQueueItem[] => {
    const items: TimelineQueueItem[] = [];

    if (structural.value) {
      const added = state.order.filter((id) => !state.committed.includes(id));
      const removed = state.committed.filter((id) => !state.order.includes(id));

      if (!added.length && !removed.length) {
        items.push({
          id: -1,
          tag: "Structure",
          text: `New order for ${state.order.length} shots`,
          reset: true,
        });
      }

      added.forEach((id) => {
        items.push({
          id: -1,
          tag: "Structure",
          text: `Bring in "${getTimelineClip(id)?.caption ?? ""}"`,
          reset: true,
        });
      });

      removed.forEach((id) => {
        items.push({
          id: -1,
          tag: "Structure",
          text: `Take out "${getTimelineClip(id)?.caption ?? ""}"`,
          reset: true,
        });
      });
    }

    state.pins.forEach((pin) => {
      items.push({
        id: pin.id,
        tag: pin.tag,
        text: pin.text,
        book: pin.book,
        tail: pin.tail,
        pin: pin.id,
      });
    });

    if (state.composer.trim()) {
      items.push({
        id: -2,
        tag: "Recut",
        text: state.composer.trim(),
        composer: true,
      });
    }

    return items;
  });

  const removedIds = computed(() =>
    state.committed.filter((id) => !state.order.includes(id)),
  );

  const casualtyText = computed(() => {
    if (removedIds.value.length === 0) {
      return "";
    }

    const names = removedIds.value
      .map((id) => `"${getTimelineClip(id)?.caption ?? ""}"`)
      .join(" and ");

    return `Taking out ${names} removes ${removedIds.value.length === 1 ? "its captions" : "their captions"} — the words will be rewritten for the new order. Your placement and styling carry over.`;
  });

  const commitLabel = computed(() => {
    if (isRunning.value) {
      return state.runKind === "execute" ? "Assembling…" : "Running…";
    }

    if (judgment.value) {
      return "Run";
    }

    if (structural.value) {
      return "Apply cut list";
    }

    return "Run signature again";
  });

  const runHint = computed(() => {
    if (isRunning.value) {
      return "Nothing queues while it works.";
    }

    if (judgment.value) {
      return "One Run — structure and judgement together. Costs a run.";
    }

    if (structural.value) {
      return "Boring assemble. No new choices, no re-judging.";
    }

    return "Drag on the lanes, or point at a line in the transcript.";
  });

  const runSources = computed((): TimelineRunSource[] => {
    const t = runTime.value;
    const dur = total.value;

    return getAllTimelineClips().map((clip, index) => {
      const clipCount = getAllTimelineClips().length;
      const doneAt = (index + 1) * (dur / (clipCount + 1.4));
      const done = t > doneAt;
      const active = !done && t > doneAt - dur / (clipCount + 1.4);
      const inCut = state.order.includes(clip.id);

      return {
        id: clip.id,
        name: clip.caption,
        status: done
          ? inCut
            ? "read · in the cut"
            : "read · held back"
          : active
            ? "reading and transcribing…"
            : "queued",
        inCut,
        done,
        active,
        thumb: TIMELINE_THUMBS[clip.id] ?? "",
      };
    });
  });

  const railTitle = computed(() => {
    if (state.version === 0) {
      return "Reading your sources";
    }

    if (state.runKind === "execute") {
      return "Assembling your cut list";
    }

    return "Sources";
  });

  const runWhy = computed(() => {
    if (state.version === 0) {
      return "First pass. Six sources in — every choice it makes lands on the lanes below as it makes it.";
    }

    if (state.runKind === "execute") {
      return "Your order, exactly. The editor is not re-judging anything.";
    }

    return "House book: fast cuts, bold captions, no throat-clearing.";
  });

  const failBad = computed(() =>
    TIMELINE_FAILURE.bad.map((item) => ({
      ...item,
      clip: getTimelineClip(item.id),
    })),
  );

  const failKeepers = computed(() =>
    getAllTimelineClips().filter(
      (clip) => !TIMELINE_FAILURE.bad.some((bad) => bad.id === clip.id),
    ),
  );

  const retrying = computed(() =>
    failBad.value.filter((item) => !state.failDrop.includes(item.id)),
  );

  const recoverLabel = computed(() => {
    if (retrying.value.length === 0) {
      return `Run with the other ${failKeepers.value.length}`;
    }

    if (retrying.value.length === failBad.value.length) {
      return "Retry all six";
    }

    return `Retry ${retrying.value.length}, drop ${state.failDrop.length}`;
  });

  const recoverHint = computed(() => {
    if (retrying.value.length === 0) {
      return "Both problem files sit out. The cut gets built from what read cleanly.";
    }

    if (state.failDrop.length) {
      return "It re-reads the ones you kept. The dropped files stay on the reel — you can bring them back later.";
    }

    return "Same six files, same signature. A timeout usually clears; variable frame rate usually doesn't.";
  });

  function buildBlockModel(
    item: {
      id: string;
      kind: TimelineBlockModel["kind"];
      at: number;
      len: number;
      label: string;
      title: string;
      num?: string;
      chipText?: string;
      thumb?: string;
      trimLeft?: boolean;
      trimRight?: boolean;
      visible: boolean;
      glow: boolean;
    },
    fittedLabels: Map<string, string>,
  ): TimelineBlockModel {
    const width = geometry.value.blockWidth(item.len);
    const showHand = width > 30;
    const showLabel = item.kind !== "shot" && width > 32;
    const showChip = item.kind === "shot" && width > 54;
    const showTile = item.kind !== "shot" && width > 132;
    const oneLine = showTile || width > 190;
    const padX = showHand ? 8 : 5;
    const avail = width - 2 - padX * 2 - (showTile ? 21 : 0);
    const wrapFits =
      !oneLine &&
      item.label.length > 0 &&
      avail > 0 &&
      item.kind !== "shot";

    return {
      id: item.id,
      kind: item.kind,
      at: item.at,
      len: item.len,
      label: item.label,
      fitted: fittedLabels.get(item.id) ?? item.label,
      title: item.title,
      num: item.num ?? "",
      chipText: item.chipText ?? "",
      thumb: item.thumb,
      selected:
        !isRunning.value &&
        (item.kind === "shot"
          ? selKind.value === "shot" &&
            state.order[shotIndex.value] === item.id
          : state.selId === item.id),
      trimLeft: Boolean(item.trimLeft),
      trimRight: Boolean(item.trimRight),
      showLabel,
      showChip,
      showTile,
      showWave: item.kind === "music" && width > 240,
      wrapFits,
      oneLine,
      visible: item.visible,
      glow: item.glow,
    };
  }

  const lanes = computed((): TimelineLaneModel[] => {
    const running = isRunning.value;
    const t = runTime.value;
    const dur = total.value;

    const shotItems = state.order.map((id, index) => {
      const clip = getTimelineClip(id);
      const len = state.lens[id] ?? clip?.src ?? 0;
      const at = starts.value[index] ?? 0;

      return {
        id,
        kind: "shot" as const,
        at,
        len,
        label: clip?.caption ?? "",
        title: `${clip?.meta ?? ""} · ${len.toFixed(1)}s — drag to reorder, drag the right edge to trim`,
        num: String(index + 1),
        chipText: `${clip?.meta.split(" · ")[0] ?? ""} · ${len.toFixed(1)}s`,
        thumb: TIMELINE_THUMBS[id],
        trimLeft: false,
        trimRight: true,
        visible: blockShown("shot", index, state.order.length, t, dur, running),
        glow: blockGlows("shot", index, state.order.length, t, dur, running),
      };
    });

    const capEvents = state.events.filter((event) => event.kind === "cap");
    const picEvents = state.events.filter((event) => event.kind === "pic");

    const capItems = capEvents.map((event, index) => ({
      id: event.id,
      kind: "cap" as const,
      at: event.at,
      len: event.dur,
      label: event.text ?? "",
      title: `"${event.text ?? ""}" · ${event.dur.toFixed(1)}s — drag to move in time, drag an edge to change how long it holds`,
      trimLeft: true,
      trimRight: true,
      visible: blockShown("cap", index, capEvents.length, t, dur, running),
      glow: blockGlows("cap", index, capEvents.length, t, dur, running),
    }));

    const picItems = picEvents.map((event, index) => ({
      id: event.id,
      kind: "pic" as const,
      at: event.at,
      len: event.dur,
      label: event.label ?? "",
      title: `${event.label ?? ""} · ${event.dur.toFixed(1)}s — drag to move, drag an edge to change its length`,
      trimLeft: true,
      trimRight: true,
      visible: blockShown("pic", index, picEvents.length, t, dur, running),
      glow: blockGlows("pic", index, picEvents.length, t, dur, running),
    }));

    const musicItems = [
      {
        id: "music",
        kind: "music" as const,
        at: state.musicAt,
        len: dur,
        label: TIMELINE_MUSIC_LABEL,
        title: "Music bed — drag to slide the bed against the cut",
        trimLeft: false,
        trimRight: false,
        visible: blockShown("music", 0, 1, t, dur, running),
        glow: blockGlows("music", 0, 1, t, dur, running),
      },
    ];

    const laneInputs = [
      { key: "shot", items: shotItems },
      { key: "cap", items: capItems },
      { key: "pic", items: picItems },
      { key: "music", items: musicItems },
    ] as const;

    const fittedMaps = laneInputs.map(({ items }) =>
      fitLaneLabels(
        items.map((item) => ({
          id: item.id,
          kind: item.kind,
          label: item.label,
          at: item.at,
          len: item.len,
        })),
        geometry.value,
      ),
    );

    const overlayCadence = computeKindCadence(state.events, "pic");

    return [
      {
        k: "shot",
        name: "Shots",
        count: String(state.order.length),
        height: TIMELINE_LANE_HEIGHTS.shot,
        icon: TIMELINE_LANE_ICONS.shot,
        color: TIMELINE_KIND.shot.block,
        sub: state.order.length
          ? `avg ${(dur / state.order.length).toFixed(1)}s`
          : "",
        subTitle: "",
        warn: false,
        items: shotItems.map((item) =>
          buildBlockModel(item, fittedMaps[0] ?? new Map()),
        ),
        emptyText: running ? "waiting" : "nothing here",
        activeDuringRun: activeLane.value === "shot",
      },
      {
        k: "cap",
        name: "Captions",
        count: String(capItems.length),
        height: TIMELINE_LANE_HEIGHTS.cap,
        icon: TIMELINE_LANE_ICONS.cap,
        color: TIMELINE_KIND.cap.block,
        sub: changeGap.value ? `every ${changeGap.value.toFixed(1)}s` : "",
        subTitle: `${state.events.length} on-screen changes, one every ${changeGap.value.toFixed(1)}s — ${
          offHouse.value
            ? `house pace is every ${TIMELINE_HOUSE_GAP.toFixed(1)}s`
            : "matches house pace"
        }`,
        warn: offHouse.value,
        items: capItems.map((item) =>
          buildBlockModel(item, fittedMaps[1] ?? new Map()),
        ),
        emptyText: running ? "waiting" : "nothing here",
        activeDuringRun: activeLane.value === "cap",
      },
      {
        k: "pic",
        name: "Overlays",
        count: String(picItems.length),
        height: TIMELINE_LANE_HEIGHTS.pic,
        icon: TIMELINE_LANE_ICONS.pic,
        color: TIMELINE_KIND.pic.block,
        sub: overlayCadence ? `one per ${overlayCadence.toFixed(1)}s` : "",
        subTitle: `One overlay every ${overlayCadence.toFixed(1)}s`,
        warn: false,
        items: picItems.map((item) =>
          buildBlockModel(item, fittedMaps[2] ?? new Map()),
        ),
        emptyText: running ? "waiting" : "nothing here",
        activeDuringRun: activeLane.value === "pic",
      },
      {
        k: "music",
        name: "Sound",
        count: "1",
        height: TIMELINE_LANE_HEIGHTS.music,
        icon: TIMELINE_LANE_ICONS.music,
        color: TIMELINE_KIND.music.block,
        sub: `bed ${state.musicVol}%`,
        subTitle: `Music at ${state.musicVol}%, ducking to ${Math.round(state.musicVol * 0.4)}% under the voice`,
        warn: false,
        items: musicItems.map((item) =>
          buildBlockModel(item, fittedMaps[3] ?? new Map()),
        ),
        emptyText: running ? "waiting" : "nothing here",
        activeDuringRun: activeLane.value === "music",
      },
    ];
  });

  const playheadLeft = computed(
    () =>
      TIMELINE_GUTTER +
      8 +
      geometry.value.x(Math.min(options.currentTime.value, total.value)),
  );

  const dropLeft = computed(() => {
    if (state.dropIdx < 0 || !drag.value) {
      return 0;
    }

    const order = state.order;
    const index = Math.min(state.dropIdx, order.length - 1);
    const startAt = starts.value[index] ?? 0;
    const at =
      startAt +
      (state.dropIdx >= order.length
        ? state.lens[order[order.length - 1] ?? ""] ?? 0
        : 0);

    return geometry.value.x(at);
  });

  function patchEvent(id: string, fields: Partial<TimelineEvent>): void {
    state.events = state.events.map((event) =>
      event.id === id ? { ...event, ...fields } : event,
    );
  }

  function save(message: string): void {
    showSnackbar(`${message} — no run needed`, "success");
  }

  function flash(message: string): void {
    showSnackbar(message, "info");
  }

  function setRipple(text: string): void {
    if (rippleTimer) {
      clearTimeout(rippleTimer);
    }

    state.ripple = text;

    if (text) {
      rippleTimer = setTimeout(() => {
        state.ripple = null;
      }, 5400);
    }
  }

  function clearRipple(): void {
    if (state.ripple) {
      if (rippleTimer) {
        clearTimeout(rippleTimer);
      }

      state.ripple = null;
    }
  }

  function dismissRipple(): void {
    clearRipple();
  }

  function queuePin(
    tag: string,
    text: string,
    options?: { key?: string; book?: string; tail?: string },
  ): void {
    if (options?.key) {
      const existing = state.pins.findIndex((pin) => pin.key === options.key);

      if (existing >= 0) {
        const pin = state.pins[existing];

        if (pin) {
          state.pins[existing] = { ...pin, tag, text };
        }
      } else {
        state.pins.push({
          id: state.nextPin,
          tag,
          text,
          key: options.key,
          book: options.book,
          tail: options.tail,
        });
        state.nextPin += 1;
      }
    } else {
      state.pins.push({
        id: state.nextPin,
        tag,
        text,
        book: options?.book,
        tail: options?.tail,
      });
      state.nextPin += 1;
    }

    flash(`${tag} queued — nothing runs until you Run.`);
  }

  function queueTrim(
    shotId: string,
    shotIndexValue: number,
    nowLen: number,
    cum: number,
  ): void {
    const key = `trim:${shotId}`;

    if (Math.abs(cum) < 0.08) {
      state.pins = state.pins.filter((pin) => pin.key !== key);
      return;
    }

    const text = `Shot ${shotIndexValue + 1} to ${nowLen.toFixed(1)}s — ${Math.abs(cum).toFixed(1)}s ${cum < 0 ? "off the tail" : "back on"}`;
    queuePin("Trim", text, { key });
  }

  function queueLineAction(line: TimelineTranscriptLine): void {
    state.line = line.id;
    queuePin(
      line.cut ? "Put back" : "Trim",
      `${line.cut ? "Put back" : "Cut"} "${line.text}" at ${formatTimestamp(line.at)}`,
      { key: `line:${line.id}` },
    );
  }

  function selectLine(line: TimelineScriptLineView): void {
    state.line = line.id;
    state.selId = "shot";
    options.onSeek(Math.min(total.value - 0.2, line.at));
  }

  function toggleUnusedOpen(clipId: string): void {
    if (state.open.includes(clipId)) {
      state.open = state.open.filter((id) => id !== clipId);
    } else {
      state.open = [...state.open, clipId];
    }
  }

  function bringInClip(clipId: string): void {
    const clip = getTimelineClip(clipId);

    if (!clip || state.order.includes(clipId)) {
      return;
    }

    state.order = [...state.order, clipId];
    state.lens = { ...state.lens, [clipId]: clip.src };
    clearRipple();
    flash(`"${clip.caption}" added at the end of the shots lane. Drag it to move.`);
  }

  function removeQueueItem(item: TimelineQueueItem): void {
    if (item.pin) {
      state.pins = state.pins.filter((pin) => pin.id !== item.pin);
      return;
    }

    if (item.composer) {
      state.composer = "";
      return;
    }

    if (item.reset) {
      state.order = [...state.committed];
    }
  }

  function setPace(pace: string): void {
    if (state.pace === pace) {
      return;
    }

    state.pace = pace;
    const label =
      TIMELINE_PACES.find((option) => option.v === pace)?.label ?? pace;
    queuePin("Pace", `Re-cut at ${label.toLowerCase()} pace (${pace.split("· ")[1] ?? pace})`);
  }

  function toggleFailDrop(clipId: string): void {
    if (state.failDrop.includes(clipId)) {
      state.failDrop = state.failDrop.filter((id) => id !== clipId);
    } else {
      state.failDrop = [...state.failDrop, clipId];
    }
  }

  function stopRunLoop(): void {
    if (runTimer) {
      clearTimeout(runTimer);
      runTimer = null;
    }

    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function tickRunLoop(): void {
    if (state.mode !== "running") {
      return;
    }

    const elapsed = performance.now() - runStart;

    if (elapsed >= runDur) {
      finishRun();
      return;
    }

    state.runTime = (elapsed / runDur) * total.value;
    options.onSeek(state.runTime);
    rafId = requestAnimationFrame(tickRunLoop);
  }

  function startRun(kind: RunKind): void {
    const speed = kind === "execute" ? 3.0 : 1.9;
    runDur = 30_000 / speed;
    runStart = performance.now();
    stopRunLoop();
    state.runKind = kind;
    state.mode = "running";
    state.runTime = 0;
    state.selId = null;
    panel.value = null;
    clearRipple();
    options.onSeek(0);
    options.onRunPlayingChange?.(true);
    runTimer = setTimeout(() => finishRun(), runDur + 120);
    tickRunLoop();
  }

  function finishRun(): void {
    if (state.mode !== "running") {
      return;
    }

    stopRunLoop();
    state.mode = "ready";
    state.version += 1;
    state.committed = [...state.order];
    state.baseLens = { ...state.lens };
    state.pins = [];
    state.composer = "";
    state.runTime = total.value;
    options.onSeek(Math.min(10.9, total.value - 0.2));
    options.onRunPlayingChange?.(false);
    flash(`v${state.version} is ready.`);
  }

  function skipToResult(): void {
    finishRun();
  }

  function onCommit(): void {
    if (isRunning.value) {
      return;
    }

    const kind: RunKind = judgment.value
      ? "judge"
      : structural.value
        ? "execute"
        : "judge";
    startRun(kind);
    flash(
      kind === "execute"
        ? "Assembling your cut list — no new choices."
        : `Running your direction on v${state.version}.`,
    );
  }

  function onRecover(): void {
    state.failDrop = [];
    state.mode = "ready";
    startRun("judge");
    flash(
      retrying.value.length
        ? "Re-reading and running again."
        : `Running on the ${failKeepers.value.length} clean sources.`,
    );
  }

  function onKeepVersion(): void {
    if (state.version === 0) {
      flash("Back to Create reel — the six files stay attached.");
      return;
    }

    state.mode = "ready";
    state.failDrop = [];
    state.selId = "v6";
    flash(`v${state.version} is still your reel. Nothing was lost.`);
  }

  function syncFromReelStatus(status: string | undefined): void {
    if (status === "processing" && state.mode !== "running") {
      startRun("judge");
      return;
    }

    if (status === "failed" && state.mode !== "failed") {
      state.mode = "failed";
      state.failDrop = [];
      state.selId = state.version > 0 ? "v6" : null;
    }
  }

  function moveShot(id: string, idx: number): void {
    const rest = state.order.filter((clipId) => clipId !== id);
    rest.splice(idx < 0 ? rest.length : Math.min(idx, rest.length), 0, id);
    state.order = rest;
    state.dropIdx = -1;
  }

  function selectBlock(
    id: string,
    kind: TimelineBlockModel["kind"],
    at?: number,
  ): void {
    clearRipple();

    if (kind === "music") {
      state.selId = "music";
    } else if (kind === "shot") {
      state.selId = "shot";
    } else {
      state.selId = id;
    }

    if (at !== undefined) {
      options.onSeek(at + 0.2);
    }
  }

  function onBlockPointerDown(
    event: PointerEvent,
    block: TimelineBlockModel,
    kind: TimelineDragKind,
  ): void {
    if (isRunning.value) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    if (block.kind !== "shot") {
      clearRipple();
    }

    selectBlock(block.id, block.kind, block.at);

    if (kind === "shotmove") {
      drag.value = {
        kind,
        id: block.id,
        sx: event.clientX,
        oat: block.at,
        odur: block.len,
        olen: block.len,
      };
      return;
    }

    if (kind === "shottrim") {
      drag.value = {
        kind,
        id: block.id,
        sx: event.clientX,
        oat: block.at,
        odur: block.len,
        olen: block.len,
      };
      return;
    }

    if (kind === "musicmove") {
      drag.value = {
        kind,
        id: block.id,
        sx: event.clientX,
        oat: state.musicAt,
        odur: block.len,
        olen: block.len,
      };
      return;
    }

    drag.value = {
      kind,
      id: block.id,
      sx: event.clientX,
      oat: block.at,
      odur: block.len,
      olen: block.len,
    };
  }

  function onPointerMove(event: PointerEvent): void {
    const activeDrag = drag.value;

    if (!activeDrag) {
      return;
    }

    const pps = geometry.value.pps || 24;
    const deltaSeconds = (event.clientX - activeDrag.sx) / pps;

    if (activeDrag.kind === "evmove") {
      const max = total.value - activeDrag.odur;
      patchEvent(activeDrag.id, {
        at: Math.max(
          0,
          Math.min(max, Number((activeDrag.oat + deltaSeconds).toFixed(2))),
        ),
      });
    } else if (activeDrag.kind === "evtrimL") {
      const end = activeDrag.oat + activeDrag.odur;
      const at = Math.max(
        0,
        Math.min(end - 0.4, activeDrag.oat + deltaSeconds),
      );
      patchEvent(activeDrag.id, {
        at: Number(at.toFixed(2)),
        dur: Number((end - at).toFixed(2)),
      });
    } else if (activeDrag.kind === "evtrimR") {
      patchEvent(activeDrag.id, {
        dur: Number(
          Math.max(
            0.4,
            Math.min(
              total.value - activeDrag.oat,
              activeDrag.odur + deltaSeconds,
            ),
          ).toFixed(2),
        ),
      });
    } else if (activeDrag.kind === "musicmove") {
      state.musicAt = Number(
        Math.max(-6, Math.min(6, activeDrag.oat + deltaSeconds)).toFixed(2),
      );
    } else if (activeDrag.kind === "shottrim") {
      const clip = getTimelineClip(activeDrag.id);
      const len = Math.max(
        1.6,
        Math.min(clip?.src ?? activeDrag.olen, activeDrag.olen + deltaSeconds),
      );
      state.lens[activeDrag.id] = Number(len.toFixed(2));
    } else if (activeDrag.kind === "shotmove") {
      const shotLen = state.lens[activeDrag.id] ?? activeDrag.olen;
      const at = activeDrag.oat + deltaSeconds + shotLen / 2;
      let idx = 0;

      for (let i = 0; i < state.order.length; i++) {
        const orderId = state.order[i];
        const mid =
          (starts.value[i] ?? 0) + (state.lens[orderId ?? ""] ?? 0) / 2;

        if (at > mid) {
          idx = i + 1;
        }
      }

      const from = state.order.indexOf(activeDrag.id);

      if (idx > from) {
        idx -= 1;
      }

      if (state.dropIdx !== idx) {
        state.dropIdx = idx;
      }
    }
  }

  function onPointerUp(): void {
    const activeDrag = drag.value;

    if (!activeDrag) {
      return;
    }

    drag.value = null;

    if (activeDrag.kind === "evmove") {
      save("Timing saved");
    } else if (
      activeDrag.kind === "evtrimL" ||
      activeDrag.kind === "evtrimR"
    ) {
      save("Length saved");
    } else if (activeDrag.kind === "musicmove") {
      save("Music bed moved");
    } else if (activeDrag.kind === "shottrim") {
      state.dropIdx = -1;
      const now = state.lens[activeDrag.id] ?? activeDrag.olen;
      const shift = Number((now - activeDrag.olen).toFixed(2));

      if (Math.abs(shift) < 0.08) {
        return;
      }

      const index = state.order.indexOf(activeDrag.id);
      const after = state.order.slice(index + 1);
      const magnitude = Math.abs(shift).toFixed(1);

      setRipple(
        after.length
          ? `Shot${after.length > 1 ? "s " : " "}${after.map((id) => state.order.indexOf(id) + 1).join(" and ")} slid ${magnitude}s ${shift < 0 ? "earlier" : "later"}.`
          : `Nothing after it — the reel is ${magnitude}s ${shift < 0 ? "shorter" : "longer"}.`,
      );

      const base =
        state.baseLens[activeDrag.id] ??
        getTimelineClip(activeDrag.id)?.src ??
        activeDrag.olen;
      const cumulative = Number((now - base).toFixed(2));
      queueTrim(activeDrag.id, index, now, cumulative);
    } else if (activeDrag.kind === "shotmove") {
      const idx = state.dropIdx;
      state.dropIdx = -1;

      if (idx < 0 || idx === state.order.indexOf(activeDrag.id)) {
        return;
      }

      moveShot(activeDrag.id, idx);
      flash(`Shot moved to ${idx + 1}. Queued — nothing runs yet.`);
    }
  }

  function stepEvent(direction: -1 | 1): void {
    clearRipple();
    const list = [...state.events].sort((a, b) => a.at - b.at);
    const index = list.findIndex((event) => event.id === state.selId);
    const nextIndex = Math.max(
      0,
      Math.min(list.length - 1, (index < 0 ? 0 : index) + direction),
    );
    const event = list[nextIndex];

    if (!event) {
      return;
    }

    state.selId = event.id;
    options.onSeek(event.at + 0.2);
  }

  function seekToTop(): void {
    options.onSeek(0);
  }

  function deleteSelected(): void {
    if (isRunning.value) {
      return;
    }

    const id = state.selId;

    if (!id) {
      return;
    }

    if (id === "music") {
      flash("The music bed can't be deleted — mute it, or swap the track.");
      return;
    }

    if (id === "shot") {
      const index = shotIndex.value;
      const clipId = state.order[index];

      if (!clipId || state.order.length < 2) {
        flash("That's the only shot left — bring another in first.");
        return;
      }

      state.order = state.order.filter((item) => item !== clipId);
      state.selId = null;
      clearRipple();
      flash(
        `"${getTimelineClip(clipId)?.caption ?? ""}" taken out. Queued — nothing runs yet.`,
      );
      return;
    }

    const event = state.events.find((item) => item.id === id);

    if (!event) {
      return;
    }

    state.events = state.events.filter((item) => item.id !== id);
    state.selId = "shot";
    save(event.kind === "cap" ? "Caption removed" : "Overlay removed");
  }

  function closePanel(): void {
    panel.value = null;
  }

  function onToolClick(tool: TimelineToolView): void {
    if (tool.panel) {
      panel.value = panel.value === tool.panel ? null : tool.panel;
      return;
    }

    if (tool.act) {
      save(tool.act);
      return;
    }

    if (tool.k === "dup" && selEvent.value?.kind === "cap") {
      const copy = {
        ...selEvent.value,
        id: `d${Date.now()}`,
        at: Math.min(
          total.value - selEvent.value.dur,
          selEvent.value.at + selEvent.value.dur,
        ),
      };
      state.events = [...state.events, copy].sort((a, b) => a.at - b.at);
      state.selId = copy.id;
      save(`Caption duplicated at ${formatTimestamp(copy.at)}`);
      return;
    }

    if (tool.q) {
      flash(`${tool.label} queued — nothing runs until you Run.`);
    }
  }

  function observeTimelineWidth(element: HTMLElement | null): (() => void) | void {
    if (!element) {
      return;
    }

    const observer = new ResizeObserver(() => {
      const width = element.getBoundingClientRect().width;

      if (Math.abs(width - tlWidth.value) > 1) {
        tlWidth.value = width;
      }
    });

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }

  function onKeyDown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName;

    if (
      tag === "INPUT" ||
      tag === "TEXTAREA" ||
      target?.isContentEditable
    ) {
      return;
    }

    if (event.key === "Escape") {
      if (panel.value) {
        panel.value = null;
        return;
      }

      state.selId = null;
      return;
    }

    if (isRunning.value) {
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      stepEvent(1);
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      stepEvent(-1);
      return;
    }

    if (event.key === " ") {
      event.preventDefault();
      options.onTogglePlay();
      return;
    }

    if (event.key === "Delete" || event.key === "Backspace") {
      if (!state.selId) {
        return;
      }

      event.preventDefault();
      deleteSelected();
    }
  }

  function hydrateFromSourceClips(
    clips: ReelSourceClip[],
    composition?: Record<string, unknown> | null,
  ): void {
    setActiveTimelineClips(timelineClipsFromSources(clips));

    const picture = (
      composition as
        | { tracks?: { picture?: Array<{ id: string; length: number }> } }
        | null
        | undefined
    )?.tracks?.picture;

    if (picture && picture.length > 0) {
      state.order = picture.map((item) => item.id);
      state.committed = [...state.order];
      const lens: Record<string, number> = {};

      for (const item of picture) {
        lens[item.id] = item.length;
      }

      state.lens = lens;
      state.baseLens = { ...lens };
      return;
    }

    if (clips.length === 0) {
      return;
    }

    const sorted = [...clips].sort((left, right) => left.sort - right.sort);
    state.order = sorted.map((clip) => clip.id);
    state.committed = [...state.order];

    const lens: Record<string, number> = {};

    for (const clip of sorted) {
      const timelineClip = getTimelineClip(clip.id);
      lens[clip.id] = timelineClip?.src ?? 3;
    }

    state.lens = lens;
    state.baseLens = { ...lens };
  }

  if (options.sourceClips) {
    watch(
      [() => options.sourceClips!.value, () => options.composition?.value],
      ([clips, composition]) => {
        hydrateFromSourceClips(clips ?? [], composition ?? null);
      },
      { immediate: true, deep: true },
    );
  }

  onMounted(() => {
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
    syncFromReelStatus(options.reelStatus.value);
  });

  onBeforeUnmount(() => {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("keydown", onKeyDown);
    stopRunLoop();

    if (rippleTimer) {
      clearTimeout(rippleTimer);
    }
  });

  watch(
    () => options.reelStatus.value,
    (status) => syncFromReelStatus(status),
  );

  return {
    state,
    total,
    geometry,
    ticks,
    lanes,
    playheadLeft,
    dropLeft,
    drag,
    selKind,
    selectionMeta,
    tools,
    deleteHint,
    panel,
    captionCount,
    isRunning,
    isFailed,
    isEditing,
    currentBeat,
    activeLane,
    scriptLines,
    scriptMeta,
    unusedClips,
    unusedCount,
    queue,
    casualtyText,
    commitLabel,
    runHint,
    runSources,
    railTitle,
    runWhy,
    failBad,
    failKeepers,
    recoverLabel,
    recoverHint,
    retrying,
    linesForClip,
    closePanel,
    ripple: computed(() => state.ripple),
    dismissRipple,
    observeTimelineWidth,
    selectBlock,
    onBlockPointerDown,
    stepEvent,
    seekToTop,
    onToolClick,
    dropIdx: computed(() => state.dropIdx),
    selectLine,
    queueLineAction,
    toggleUnusedOpen,
    bringInClip,
    removeQueueItem,
    setPace,
    toggleFailDrop,
    startRun,
    finishRun,
    skipToResult,
    onCommit,
    onRecover,
    onKeepVersion,
    syncFromReelStatus,
    hydrateFromSourceClips,
  };
}

export type ReelTimelineController = ReturnType<typeof useReelTimeline>;
