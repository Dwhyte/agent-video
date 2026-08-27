import type { TimelineEvent } from "~/lib/reels/timelineFixture";

export const TIMELINE_GUTTER = 96;
export const TIMELINE_BODY_PAD_RIGHT = 12;
export const TIMELINE_FRAME_STRIP_WIDTH = 46;

export const TIMELINE_LANE_HEIGHTS = {
  shot: 56,
  cap: 44,
  pic: 44,
  music: 40,
} as const;

export const TIMELINE_FONT_ONE_LINE =
  "600 10.5px Inter, system-ui, sans-serif";
export const TIMELINE_FONT_TWO_LINE = "600 9px Inter, system-ui, sans-serif";

let measureContext: CanvasRenderingContext2D | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (import.meta.server) {
    return null;
  }

  if (!measureContext) {
    measureContext = document.createElement("canvas").getContext("2d");
  }

  return measureContext;
}

export function textPx(str: string, font: string): number {
  const ctx = getMeasureContext();

  if (!ctx) {
    return str.length * 6;
  }

  ctx.font = font;
  return ctx.measureText(String(str)).width;
}

export function longestWordPx(str: string, font: string): number {
  return String(str)
    .trim()
    .split(/\s+/)
    .reduce((max, word) => Math.max(max, textPx(word, font)), 0);
}

export function headFit(text: string, cap: number, font: string): string {
  const trimmed = String(text).trim();

  if (cap <= 0) {
    return "";
  }

  if (textPx(trimmed, font) <= cap) {
    return trimmed;
  }

  for (let n = trimmed.length - 1; n >= 1; n--) {
    const candidate = `${trimmed.slice(0, n).replace(/\s+$/, "")}…`;

    if (textPx(candidate, font) <= cap) {
      return candidate;
    }
  }

  return "…";
}

export function midFit(text: string, cap: number, font: string): string {
  const trimmed = String(text).trim();

  if (cap <= 0) {
    return "";
  }

  if (textPx(trimmed, font) <= cap) {
    return trimmed;
  }

  for (let keep = trimmed.length - 1; keep >= 2; keep--) {
    const headLength = Math.ceil(keep * 0.5);
    const candidate =
      `${trimmed.slice(0, headLength).replace(/\s+$/, "")}…` +
      `${trimmed.slice(trimmed.length - (keep - headLength)).replace(/^\s+/, "")}`;

    if (textPx(candidate, font) <= cap) {
      return candidate;
    }
  }

  return "…";
}

export type TimelineGeometry = {
  trackWidth: number;
  pps: number;
  x: (seconds: number) => number;
  blockWidth: (seconds: number) => number;
};

export function createTimelineGeometry(
  tlWidth: number,
  totalSeconds: number,
): TimelineGeometry {
  const trackWidth = Math.max(
    220,
    tlWidth - TIMELINE_GUTTER - TIMELINE_BODY_PAD_RIGHT,
  );
  const pps = trackWidth / totalSeconds;

  return {
    trackWidth,
    pps,
    x: (seconds: number) => seconds * pps,
    blockWidth: (seconds: number) => Math.max(10, seconds * pps - 2),
  };
}

export type TimelineTick = {
  sec: number;
  big: boolean;
  label: string;
};

export function buildTimelineTicks(
  totalSeconds: number,
  x: (seconds: number) => number,
  formatTime: (seconds: number) => string,
): TimelineTick[] {
  const count = Math.floor(totalSeconds / 2.5) + 1;

  return Array.from({ length: count }, (_, index) => {
    const sec = index * 2.5;
    const big = index % 2 === 0;

    return {
      sec,
      big,
      label:
        big && x(totalSeconds) - x(sec) > 34 ? formatTime(sec) : "",
    };
  });
}

export type LabelFitInput = {
  id: string;
  kind: string;
  label: string;
  at: number;
  len: number;
};

export function fitLaneLabels(
  items: LabelFitInput[],
  geometry: TimelineGeometry,
): Map<string, string> {
  const metas = items.map((item) => {
    const width = geometry.blockWidth(item.len);
    const showHand = width > 30;
    const padX = showHand ? 8 : 5;
    const showTile = item.kind !== "shot" && width > 132;
    const oneLine = showTile || width > 190;
    const avail = width - 2 - padX * 2 - (showTile ? 21 : 0);
    const font = oneLine ? TIMELINE_FONT_ONE_LINE : TIMELINE_FONT_TWO_LINE;
    const wrapFits =
      !oneLine && longestWordPx(item.label, TIMELINE_FONT_TWO_LINE) <= avail;

    return {
      id: item.id,
      font,
      cap: wrapFits ? avail * 2 * 0.94 : avail,
      label: item.label,
    };
  });

  const fitted = new Map<string, string>();

  for (const meta of metas) {
    fitted.set(meta.id, headFit(meta.label, meta.cap, meta.font));
  }

  const seen: Record<string, number> = {};

  for (const value of fitted.values()) {
    seen[value] = (seen[value] ?? 0) + 1;
  }

  for (const meta of metas) {
    const current = fitted.get(meta.id) ?? "";

    if ((seen[current] ?? 0) > 1) {
      fitted.set(meta.id, midFit(meta.label, meta.cap, meta.font));
    }
  }

  return fitted;
}

export function computeChangeGap(events: TimelineEvent[]): number {
  const sorted = [...events].sort((a, b) => a.at - b.at);

  if (sorted.length < 2) {
    return 0;
  }

  return (
    sorted
      .slice(1)
      .reduce(
        (sum, event, index) => sum + (event.at - sorted[index]!.at),
        0,
      ) / (sorted.length - 1)
  );
}

export function computeKindCadence(
  events: TimelineEvent[],
  kind: "cap" | "pic",
): number {
  const list = events
    .filter((event) => event.kind === kind)
    .sort((a, b) => a.at - b.at);

  if (list.length < 2) {
    return 0;
  }

  return (
    list
      .slice(1)
      .reduce(
        (sum, event, index) => sum + (event.at - list[index]!.at),
        0,
      ) / (list.length - 1)
  );
}
