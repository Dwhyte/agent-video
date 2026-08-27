import { formatTimestamp } from "~/lib/mediaUpload";
import {
  TIMELINE_HOUSE_GAP,
  TIMELINE_KIND,
  TIMELINE_LANE_ICONS,
  TIMELINE_MUSIC_LABEL,
  TIMELINE_SHORT_KIND,
  TIMELINE_THUMBS,
  TIMELINE_TOOL_ICONS,
  TIMELINE_TOOL_SETS,
  computeShotStarts,
  computeTimelineTotal,
  createInitialTimelineState,
  getTimelineClip,
  type TimelineEvent,
  type TimelineSelKind,
} from "~/lib/reels/timelineFixture";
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
};

export type TimelineDragKind =
  | "evmove"
  | "evtrimL"
  | "evtrimR"
  | "musicmove"
  | "shottrim"
  | "shotmove";

type TimelineDragState = {
  kind: TimelineDragKind;
  id: string;
  sx: number;
  oat: number;
  odur: number;
  olen: number;
};

type UseReelTimelineOptions = {
  running: Ref<boolean>;
  currentTime: Ref<number>;
  onSeek: (seconds: number) => void;
  onTogglePlay: () => void;
};

export function useReelTimeline(options: UseReelTimelineOptions) {
  const { showSnackbar } = useSnackbar();

  const state = reactive(createInitialTimelineState());
  const tlWidth = ref(760);
  const drag = ref<TimelineDragState | null>(null);
  const panel = ref<string | null>(null);
  let rippleTimer: ReturnType<typeof setTimeout> | null = null;

  const total = computed(() => computeTimelineTotal(state.order, state.lens));
  const starts = computed(() => computeShotStarts(state.order, state.lens));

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
    if (options.running.value) {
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
        item.kind === "shot"
          ? selKind.value === "shot" &&
            state.order[shotIndex.value] === item.id
          : state.selId === item.id,
      trimLeft: Boolean(item.trimLeft),
      trimRight: Boolean(item.trimRight),
      showLabel,
      showChip,
      showTile,
      showWave: item.kind === "music" && width > 240,
      wrapFits,
      oneLine,
    };
  }

  const lanes = computed((): TimelineLaneModel[] => {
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
      };
    });

    const capItems = state.events
      .filter((event) => event.kind === "cap")
      .map((event) => ({
        id: event.id,
        kind: "cap" as const,
        at: event.at,
        len: event.dur,
        label: event.text ?? "",
        title: `"${event.text ?? ""}" · ${event.dur.toFixed(1)}s — drag to move in time, drag an edge to change how long it holds`,
        trimLeft: true,
        trimRight: true,
      }));

    const picItems = state.events
      .filter((event) => event.kind === "pic")
      .map((event) => ({
        id: event.id,
        kind: "pic" as const,
        at: event.at,
        len: event.dur,
        label: event.label ?? "",
        title: `${event.label ?? ""} · ${event.dur.toFixed(1)}s — drag to move, drag an edge to change its length`,
        trimLeft: true,
        trimRight: true,
      }));

    const musicItems = [
      {
        id: "music",
        kind: "music" as const,
        at: state.musicAt,
        len: total.value,
        label: TIMELINE_MUSIC_LABEL,
        title: "Music bed — drag to slide the bed against the cut",
        trimLeft: false,
        trimRight: false,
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
          ? `avg ${(total.value / state.order.length).toFixed(1)}s`
          : "",
        subTitle: "",
        warn: false,
        items: shotItems.map((item) =>
          buildBlockModel(item, fittedMaps[0] ?? new Map()),
        ),
        emptyText: options.running.value ? "waiting" : "nothing here",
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
        emptyText: options.running.value ? "waiting" : "nothing here",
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
        emptyText: options.running.value ? "waiting" : "nothing here",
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
        emptyText: options.running.value ? "waiting" : "nothing here",
      },
    ];
  });

  const playheadLeft = computed(
    () =>
      TIMELINE_GUTTER +
      8 +
      geometry.value.x(
        Math.min(options.currentTime.value, total.value),
      ),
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
    const existing = state.pins.findIndex((pin) => pin.key === key);

    if (existing >= 0) {
      const pin = state.pins[existing];

      if (pin) {
        state.pins[existing] = {
          ...pin,
          tag: "Trim",
          text,
        };
      }
    } else {
      state.pins.push({
        id: state.nextPin,
        tag: "Trim",
        text,
        key,
      });
      state.nextPin += 1;
    }

    flash("Trim queued — nothing runs until you Run.");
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
    if (options.running.value) {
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
        const mid = (starts.value[i] ?? 0) + (state.lens[orderId ?? ""] ?? 0) / 2;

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
    if (options.running.value) {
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
      flash(`"${getTimelineClip(clipId)?.caption ?? ""}" taken out. Queued — nothing runs yet.`);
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

    if (options.running.value) {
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

  onMounted(() => {
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("keydown", onKeyDown);
  });

  onBeforeUnmount(() => {
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", onPointerUp);
    window.removeEventListener("keydown", onKeyDown);

    if (rippleTimer) {
      clearTimeout(rippleTimer);
    }
  });

  return {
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
  };
}
