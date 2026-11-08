import type { ProjectReview } from "~/features/review/queries";
import { formatTimestamp } from "~/lib/mediaPreview";

export type ProjectTab = "overview" | "versions" | "assets" | "settings";
export type AssetFilter = "all" | "broll" | "image" | "audio" | "gif";
export type AssetSort = "new" | "old" | "name";
export type AssetKind = "broll" | "image" | "audio" | "gif" | "file";

export type ProjectVersionView = {
  id: string;
  label: string;
  filename: string;
  isLatest: boolean;
  isOriginal: boolean;
  sub: string;
  note: string;
  coverUrl: string | null;
  mediaUrl: string | null;
  durationSeconds: number | null;
  sizeLabel: string;
  canPlay: boolean;
  previewFailed: boolean;
  previewState: "uploading" | "pending" | "processing" | "ready" | "failed" | "skipped" | null;
  createdAt: string;
};

export type ProjectAssetView = {
  id: string;
  filename: string;
  kind: AssetKind;
  badge: string;
  meta: string;
  createdAt: string;
  coverUrl: string | null;
  mediaUrl: string | null;
  durationSeconds: number | null;
  sizeBytes: number;
  used: boolean;
  points: number[];
  /** The project's main video (the "Original" every cut starts from). */
  isMain: boolean;
  previewState: ProjectVersionView["previewState"];
};

/** A file still sending from this tab; it becomes a real asset once its take shows up. */
export type ProjectUploadTile = {
  id: string;
  filename: string;
  kind: AssetKind;
  percent: number;
  takeId: string | null;
};

export type ProjectCutRow = {
  id: string;
  filename: string;
  kind: AssetKind;
  points: number[];
  span: string;
  coverUrl: string | null;
  mediaUrl: string | null;
};

export type ProjectPageModel = {
  name: string;
  updatedLabel: string;
  status: "ready" | "working" | null;
  needsAgent: boolean;
  agent: { id: string; name: string; kind: string; detail: string; made: string } | null;
  versions: ProjectVersionView[];
  latest: ProjectVersionView | null;
  earlier: ProjectVersionView[];
  notes: string[];
  noteLabel: string;
  assets: ProjectAssetView[];
  assetSummary: string;
  attentionCount: number;
  /** Switching the main video is only safe before V1 and while no round is running. */
  canChangeMain: boolean;
  cuts: ProjectCutRow[];
  cutDuration: number | null;
  reel: { id: string; slug: string } | null;
  projectSlug: string;
  connections: ProjectReview["connections"];
  /** Agent picked, no V1 yet. Null in every other state. */
  firstCut: ProjectFirstCut | null;
};

export type ProjectFirstCut = {
  /** First/last MCP call the agent made on this project (ms), if any. */
  agentFirstAt: number | null;
  agentLastAt: number | null;
  /** The one line shown on the card. */
  prompt: string;
  /** What Copy prompt puts on the clipboard: the line plus a handoff block with exact ids. */
  clipboard: string;
};

function firstCutPrompt(review: ProjectReview, latest: ProjectVersionView): ProjectFirstCut {
  const name = review.project.name;
  const long = (latest.durationSeconds ?? 0) > 40;
  const prompt = long
    ? `Make a first cut of ${name} from the original. Keep it under 40 seconds and use anything in Assets.`
    : `Make a first cut of ${name} from the original. Use anything in Assets.`;
  const handoff = [
    "--- agentvideo-handoff v1 ---",
    `take_id: ${latest.id}`,
    review.reel ? `reel_id: ${review.reel.id}` : null,
    review.reel ? `reel_slug: ${review.reel.slug}` : null,
    `project_name: ${name}`,
    `filename: ${latest.filename}`,
    "--- end ---",
  ].filter((line): line is string => line !== null);
  const activity = review.agentActivity;

  return {
    agentFirstAt: activity ? Date.parse(activity.firstAt) : null,
    agentLastAt: activity ? Date.parse(activity.lastAt) : null,
    prompt,
    clipboard: `${prompt}\n\n${handoff.join("\n")}`,
  };
}

const FILTERS: { id: AssetFilter; label: string; icon: string }[] = [
  { id: "all", label: "All", icon: "i-lucide-layers" },
  { id: "broll", label: "B-roll", icon: "i-lucide-film" },
  { id: "image", label: "Images", icon: "i-lucide-image" },
  { id: "audio", label: "Audio", icon: "i-lucide-audio-lines" },
  { id: "gif", label: "GIFs", icon: "i-lucide-file-image" },
];

export function projectTabs(): typeof FILTERS {
  return FILTERS;
}

export function assetKind(mediaType: string, filename: string): AssetKind {
  const lower = filename.toLowerCase();

  if (mediaType === "image/gif" || lower.endsWith(".gif")) {
    return "gif";
  }

  if (mediaType.startsWith("video/")) {
    return "broll";
  }

  if (mediaType.startsWith("image/")) {
    return "image";
  }

  if (mediaType.startsWith("audio/")) {
    return "audio";
  }

  return "file";
}

export function connectionPlatform(kind: string): string {
  if (kind === "chatgpt" || kind === "codex") {
    return "ChatGPT";
  }

  if (kind === "claude") {
    return "Claude";
  }

  if (kind === "grok" || kind === "grok_bot") {
    return "Grok";
  }

  return "Agent";
}

export function kindLabel(kind: AssetKind): string {
  if (kind === "broll") {
    return "Video";
  }

  if (kind === "image") {
    return "Image";
  }

  if (kind === "audio") {
    return "Audio";
  }

  if (kind === "gif") {
    return "GIF";
  }

  return "File";
}

export function kindIcon(kind: AssetKind): string {
  if (kind === "broll") {
    return "i-lucide-film";
  }

  if (kind === "image" || kind === "gif") {
    return kind === "gif" ? "i-lucide-file-image" : "i-lucide-image";
  }

  if (kind === "audio") {
    return "i-lucide-audio-lines";
  }

  return "i-lucide-file";
}

export type CutTick = {
  left: string;
  label: string;
  edge: "start" | "mid" | "end";
};

export function cutTicks(duration: number): CutTick[] {
  const end = Number.isFinite(duration) ? duration : 0;
  const ticks: CutTick[] = [{ left: "0%", label: "0:00", edge: "start" }];

  if (end <= 0) {
    return ticks;
  }

  for (let time = 10; time < end - 0.5; time += 10) {
    ticks.push({ left: `${(time / end) * 100}%`, label: formatTimestamp(time), edge: "mid" });
  }

  ticks.push({ left: "100%", label: formatTimestamp(end), edge: "end" });

  return ticks;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) {
    return `${Math.max(0, Math.round(bytes))} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }

  const megabytes = bytes / (1024 * 1024);

  return megabytes >= 10 ? `${Math.round(megabytes)} MB` : `${megabytes.toFixed(1)} MB`;
}

function formatShownBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1000) {
    return formatBytes(bytes);
  }

  if (bytes < 1_000_000) {
    return `${Math.max(1, Math.round(bytes / 1000))} KB`;
  }

  const megabytes = bytes / 1_000_000;

  return megabytes >= 10 ? `${Math.round(megabytes)} MB` : `${megabytes.toFixed(1)} MB`;
}

export function relativeUpdated(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const delta = Date.now() - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (delta < minute) {
    return "just now";
  }

  if (delta < hour) {
    const minutes = Math.floor(delta / minute);
    return minutes === 1 ? "1 min ago" : `${minutes} min ago`;
  }

  if (delta < day) {
    const hours = Math.floor(delta / hour);
    return hours === 1 ? "1h ago" : `${hours}h ago`;
  }

  const days = Math.floor(delta / day);

  return days === 1 ? "yesterday" : `${days}d ago`;
}

function asDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

function versionWhen(value: string | Date, original: boolean, duration: number | null): string {
  const length = duration == null ? "" : formatTimestamp(duration);

  if (original) {
    return length === "" ? "Raw" : `Raw · ${length}`;
  }

  const date = asDate(value);

  if (Number.isNaN(date.getTime())) {
    return length;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - start.getTime()) / 86_400_000);
  const when = days === 0
    ? "Today"
    : days === 1
      ? "Yesterday"
      : days < 7
        ? date.toLocaleDateString(undefined, { weekday: "short" })
        : date.toLocaleDateString(undefined, { month: "short", day: "numeric" });

  return length === "" ? when : `${when} · ${length}`;
}

function badgeFor(kind: AssetKind, filename: string, duration: number | null): string {
  if (kind === "gif") {
    return "GIF";
  }

  if (kind === "image") {
    return "IMG";
  }

  if (duration != null) {
    return formatTimestamp(duration);
  }

  const extension = filename.split(".").pop()?.trim().toUpperCase() ?? "";

  return extension.length > 0 && extension.length <= 4 ? extension : "FILE";
}

function madeLabel(review: ProjectReview, connectionId: string, current: boolean): string {
  if (!current) {
    return "Connected";
  }

  const labels = review.versions
    .filter((version) => version.label !== "Original" && review.rounds.some((round) => round.agentConnectionId === connectionId && round.resultTakeId === version.id))
    .map((version) => version.label)
    .sort((left, right) => Number(left.slice(1)) - Number(right.slice(1)));

  if (labels.length === 0) {
    return "Connected";
  }

  if (labels.length === 1) {
    return `Connected · made ${labels[0]}`;
  }

  return `Connected · made ${labels[0]}–${labels[labels.length - 1]}`;
}

export function buildProjectPage(review: ProjectReview): ProjectPageModel {
  const points = new Map<string, number[]>();

  for (const usage of review.usages) {
    const current = points.get(usage.footageTakeId) ?? [];
    current.push(usage.timeSeconds);
    points.set(usage.footageTakeId, current);
  }

  const mainId = review.versions.find((version) => version.label === "Original")?.id ?? null;
  const hasCuts = review.versions.some((version) => version.label !== "Original");

  const assets: ProjectAssetView[] = review.assets.map((asset) => {
    const kind = assetKind(asset.mediaType, asset.filename);
    const assetPoints = points.get(asset.id) ?? [];
    const badge = badgeFor(kind, asset.filename, asset.durationSeconds);
    const parts = [kindLabel(kind), kind === "image" ? null : badge, formatBytes(asset.sizeBytes)].filter((part): part is string => Boolean(part));

    return {
      id: asset.id,
      filename: asset.filename,
      kind,
      badge,
      meta: parts.join(" · "),
      createdAt: new Date(asset.createdAt).toISOString(),
      coverUrl: asset.coverUrl,
      mediaUrl: asset.mediaUrl,
      durationSeconds: asset.durationSeconds,
      sizeBytes: asset.sizeBytes,
      used: assetPoints.length > 0,
      points: assetPoints,
      isMain: asset.id === mainId,
      previewState: (asset.proxyStatus ?? null) as ProjectAssetView["previewState"],
    };
  });

  const versions: ProjectVersionView[] = review.versions.map((version) => ({
    id: version.id,
    label: version.label,
    filename: version.filename,
    isLatest: version.isLatest,
    isOriginal: version.label === "Original",
    sub: versionWhen(version.createdAt, version.label === "Original", version.durationSeconds),
    note: version.note,
    coverUrl: version.coverUrl,
    mediaUrl: version.mediaUrl,
    durationSeconds: version.durationSeconds,
    sizeLabel: formatShownBytes(Number(version.sizeBytes)),
    canPlay: version.proxyStatus !== "failed" && (version.proxyStatus === "ready" || version.proxyStatus === "skipped" || Boolean(version.mediaUrl) || Boolean(version.coverUrl)),
    previewFailed: version.proxyStatus === "failed",
    previewState: (version.proxyStatus ?? null) as ProjectVersionView["previewState"],
    createdAt: new Date(version.createdAt).toISOString(),
  }));
  const latest = versions.find((version) => version.isLatest) ?? null;
  const round = latest && !latest.isOriginal
    ? review.rounds.find((item) => item.resultTakeId === latest.id)
    : undefined;
  const notes = (round?.notes ?? []).map((note) => note.body);
  const fixed = (round?.notes ?? []).filter((note) => note.status === "replied" && !note.disputedAt).length;
  const cuts = assets
    .filter((asset) => asset.points.length > 0)
    .map((asset) => ({
      id: asset.id,
      filename: asset.filename,
      kind: asset.kind,
      points: asset.points,
      span: asset.points.map((point) => formatTimestamp(point)).join(", "),
      coverUrl: asset.coverUrl,
      mediaUrl: asset.mediaUrl,
    }));
  const connection = review.connections.find((item) => item.id === review.project.agentConnectionId) ?? null;
  const versionBit = latest ? latest.label : "";
  const updated = relativeUpdated(review.project.updatedAt);

  return {
    name: review.project.name,
    updatedLabel: updated,
    status: review.status,
    needsAgent: Boolean(latest?.isOriginal && !connection),
    agent: connection
      ? {
          id: connection.id,
          name: connection.name,
          kind: connection.kind,
          detail: versionBit === "" ? `· updated ${updated}` : `· ${versionBit} · updated ${updated}`,
          made: madeLabel(review, connection.id, true),
        }
      : null,
    versions,
    latest,
    earlier: versions.filter((version) => !version.isLatest),
    notes,
    noteLabel: notes.length === 0 ? "" : `${fixed} of ${notes.length} notes fixed`,
    assets,
    assetSummary: assetSummary(assets),
    attentionCount: review.assets.filter((asset) => asset.proxyStatus === "failed").length,
    canChangeMain: !hasCuts && review.status !== "working",
    cuts,
    cutDuration: latest?.durationSeconds && latest.durationSeconds > 0 ? latest.durationSeconds : null,
    reel: review.reel,
    projectSlug: review.project.slug,
    connections: review.connections,
    firstCut: latest?.isOriginal && connection ? firstCutPrompt(review, latest) : null,
  };
}

export function filterAssets(
  assets: ProjectAssetView[],
  filter: AssetFilter | AssetFilter[],
  query: string,
  usedOnly: boolean,
  sort: AssetSort,
): ProjectAssetView[] {
  const filters = Array.isArray(filter) ? filter : filter === "all" ? [] : [filter];
  const needle = query.trim().toLowerCase();
  const rows = assets.filter((asset) => {
    if (filters.length > 0 && !filters.includes(asset.kind as AssetFilter)) {
      return false;
    }

    if (usedOnly && !asset.used) {
      return false;
    }

    return needle === "" || asset.filename.toLowerCase().includes(needle);
  });

  return rows.sort((left, right) => {
    if (sort === "name") {
      return left.filename.localeCompare(right.filename);
    }

    const delta = new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();

    return sort === "old" ? delta : -delta;
  });
}

export function assetSummary(assets: ProjectAssetView[]): string {
  const counts = assetCounts(assets);
  const parts = [
    counts.image === 0 ? "" : `${counts.image} ${counts.image === 1 ? "image" : "images"}`,
    counts.gif === 0 ? "" : `${counts.gif} ${counts.gif === 1 ? "GIF" : "GIFs"}`,
    counts.broll === 0 ? "" : `${counts.broll} ${counts.broll === 1 ? "video" : "videos"}`,
    counts.audio === 0 ? "" : `${counts.audio} audio`,
  ].filter((part) => part !== "");

  return parts.join(" · ");
}

export function assetCounts(assets: ProjectAssetView[]): Record<AssetFilter, number> {
  return {
    all: assets.length,
    broll: assets.filter((asset) => asset.kind === "broll").length,
    image: assets.filter((asset) => asset.kind === "image").length,
    audio: assets.filter((asset) => asset.kind === "audio").length,
    gif: assets.filter((asset) => asset.kind === "gif").length,
  };
}

export function agentMade(review: ProjectReview, connectionId: string): string {
  return madeLabel(review, connectionId, connectionId === review.project.agentConnectionId);
}
