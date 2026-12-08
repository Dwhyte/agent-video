import type { ProjectReview } from "~/features/review/queries";
import { batchStatus, type BatchStatus } from "~/features/review/batchStatus";
import { evieMessages, type EvieLocalUpload, type EvieMessage } from "~/features/review/evie";
import { formatTimestamp } from "~/lib/mediaPreview";
import { relativeUpdated } from "~/features/review/format";
import { roundSummary } from "~/features/review/roundSummary";

type Round = ProjectReview["rounds"][number];
type Check = ProjectReview["checks"][number];

export type PlayerVersion = {
  id: string;
  label: string;
  filename: string;
  mediaUrl: string | null;
  coverUrl: string | null;
  filmstripUrl: string | null;
  durationSeconds: number | null;
  createdAt: string;
  isLatest: boolean;
  isOriginal: boolean;
  /** Shadow still encoding: no playable URL yet. */
  preparing: boolean;
  failed: boolean;
  noteCount: number;
  sizeBytes: number;
  mediaType: string;
  width: number | null;
  height: number | null;
  /** The agent whose round produced this version. Null for the original upload. */
  madeBy: PlayerAgent | null;
};

export type PlayerAgent = { name: string; kind: string };

export type ThreadNote = { id: string; timeSeconds: number; text: string };

export type ThreadChange = {
  checkId: string;
  /** The note's time on the source version. */
  timeSeconds: number;
  /** Where the change lands in the result version. */
  afterSeconds: number;
  /** Agent's short label, or the note itself. */
  title: string;
  reply: string | null;
  /** The agent couldn't make this change; the reply says why. */
  missed: boolean;
  beforeFrameUrl: string | null;
  afterFrameUrl: string | null;
  disputed: boolean;
  canDispute: boolean;
};

export type ThreadItem =
  | { kind: "divider"; id: string; label: string }
  /** Evie's setup lines: uploads, which file is the reel, who cuts it. Derived, never stored. */
  | ({ kind: "evie" } & EvieMessage)
  | { kind: "notes"; id: string; label: string; notes: ThreadNote[] }
  /** Client-only: shown while a send is still waiting on the server. */
  | { kind: "thinking"; id: string; label: string }
  | {
      kind: "reply";
      id: string;
      agent: PlayerAgent;
      when: string;
      text: string;
      version: PlayerVersion | null;
      changes: ThreadChange[];
    }
  | {
      kind: "live";
      id: string;
      agent: PlayerAgent;
      status: BatchStatus;
      targetLabel: string;
      sourceTakeId: string;
      handoffPrompt: string | null;
      started: string;
    };

export type QueuedNote = { id: string; takeId: string; versionLabel: string; timeSeconds: number; text: string };

export type ActiveRound = {
  status: BatchStatus;
  agent: PlayerAgent;
  targetLabel: string;
  sourceLabel: string;
};

export type ScrubberDot = { id: string; timeSeconds: number; open: boolean };

export type PlayerModel = {
  name: string;
  /** Newest first, Original last. */
  versions: PlayerVersion[];
  latestId: string | null;
  agent: PlayerAgent | null;
  thread: ThreadItem[];
  queue: QueuedNote[];
  active: ActiveRound | null;
  sendMode: "batch" | "immediate";
  checks: Check[];
  rounds: Round[];
  connections: ProjectReview["connections"];
};

function asDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

export function dayLabel(value: string | Date, now = new Date()): string {
  const date = asDate(value);
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const start = new Date(date);
  start.setHours(0, 0, 0, 0);
  const days = Math.round((today.getTime() - start.getTime()) / 86_400_000);

  if (days === 0) {
    return "Today";
  }

  if (days === 1) {
    return "Yesterday";
  }

  if (days < 7) {
    return date.toLocaleDateString(undefined, { weekday: "long" });
  }

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function noteCount(count: number): string {
  return count === 1 ? "1 note" : `${count} notes`;
}

/** Where "Copy and open" sends the user. Webhook agents need no paste. */
export function agentChatUrl(kind: string): string | null {
  if (kind === "claude") {
    return "https://claude.ai/new";
  }

  if (kind === "chatgpt" || kind === "codex") {
    return "https://chatgpt.com/";
  }

  if (kind === "grok") {
    return "https://grok.com/";
  }

  return null;
}

export function versionMeta(version: PlayerVersion, changes?: number): string {
  const parts = [
    version.durationSeconds ? formatTimestamp(version.durationSeconds) : null,
    changes ? `${changes} ${changes === 1 ? "change" : "changes"}` : null,
  ].filter(Boolean);

  return parts.join(" · ");
}

/** Several videos on the reel and nobody has said which one is the reel yet. Read from saved state. */
export function needsReelPick(review: ProjectReview): boolean {
  const videos = review.assets.filter((asset) => asset.mediaType.startsWith("video/"));
  return videos.length > 1 && !videos.some((asset) => asset.id === review.project.reelTakeId);
}

export function buildPlayer(review: ProjectReview, local: EvieLocalUpload | null = null): PlayerModel {
  const authorOf = (takeId: string): PlayerAgent | null => {
    const round = review.rounds.find((item) => item.resultTakeId === takeId);

    return round ? { name: round.agentName, kind: round.agentKind ?? "" } : null;
  };
  const versions: PlayerVersion[] = review.versions.map((version) => ({
    id: version.id,
    label: version.label,
    filename: version.filename,
    mediaUrl: version.mediaUrl,
    coverUrl: version.coverUrl,
    filmstripUrl: version.filmstripUrl,
    durationSeconds: version.durationSeconds,
    createdAt: asDate(version.createdAt).toISOString(),
    isLatest: version.isLatest,
    isOriginal: version.label === "Original",
    preparing: !version.mediaUrl && version.proxyStatus !== "failed",
    failed: version.proxyStatus === "failed" && !version.mediaUrl,
    noteCount: version.noteCount,
    sizeBytes: version.sizeBytes,
    mediaType: version.mediaType,
    width: version.width,
    height: version.height,
    madeBy: authorOf(version.id),
  }));
  const byId = new Map(versions.map((version) => [version.id, version]));
  const connection = review.connections.find((item) => item.id === review.project.agentConnectionId) ?? null;
  const projectAgent = connection ? { name: connection.name, kind: connection.kind } : null;
  const roundAgent = (round: Round): PlayerAgent => ({
    name: round.agentName,
    kind: round.agentKind ?? connection?.kind ?? "",
  });
  const label = (takeId: string | null): string => (takeId ? (byId.get(takeId)?.label ?? "a removed version") : "");
  const chronological = [...review.rounds].reverse();
  const latestRoundId = review.rounds[0]?.id ?? null;
  const thread: ThreadItem[] = [];
  let lastDay = "";

  const divider = (at: string | Date): void => {
    const day = dayLabel(at);

    if (day !== lastDay) {
      thread.push({ kind: "divider", id: `day-${asDate(at).toISOString()}`, label: day });
      lastDay = day;
    }
  };

  // The version a round will produce, before it exists: one past the renders made before it was sent.
  const targetLabel = (round: Round): string => {
    if (round.resultTakeId) {
      return label(round.resultTakeId);
    }

    const before = versions.filter((version) => !version.isOriginal && asDate(version.createdAt) <= asDate(round.createdAt)).length;

    return `V${before + 1}`;
  };

  const originalVersion = versions.find((version) => version.isOriginal) ?? null;
  const evie = evieMessages({
    files: review.assets.map((asset) => ({ name: asset.filename, mediaType: asset.mediaType, sizeBytes: asset.sizeBytes })),
    reelName: originalVersion?.filename ?? null,
    agent: projectAgent,
    connections: review.connections.map((item) => ({ id: item.id, name: item.name, kind: item.kind })),
    needsReelPick: needsReelPick(review),
    hasRounds: review.rounds.length > 0,
    local,
  });

  if (evie.length > 0) {
    divider(review.project.createdAt);
    thread.push(...evie.map((message) => ({ kind: "evie" as const, ...message })));
  }

  // Agent message ids stay the same from working to delivered, so the step list is swapped
  // for the delivered message in place rather than appended.
  for (const round of chronological) {
    const status = batchStatus({ ...round, createdAt: asDate(round.createdAt).toISOString() });
    const active = status.stage !== "ready";

    divider(round.createdAt);
    thread.push({
      kind: "notes",
      id: `notes-${round.id}`,
      label: `${noteCount(round.notes.length)} on ${label(round.sourceTakeId)}${active ? " · sent" : ""}`,
      notes: status.notes.map((item) => ({ id: item.id, timeSeconds: item.timeSeconds, text: item.text })),
    });

    if (active) {
      thread.push({
        kind: "live",
        id: `agent-${round.id}`,
        agent: roundAgent(round),
        status,
        targetLabel: targetLabel(round),
        sourceTakeId: round.sourceTakeId,
        handoffPrompt: round.handoffPrompt,
        started: status.pickedUpAt ? relativeUpdated(status.pickedUpAt) : "",
      });
      continue;
    }

    const repliedAt = round.notes
      .map((item) => (item.repliedAt ? asDate(item.repliedAt).getTime() : 0))
      .reduce((max, value) => Math.max(max, value), asDate(round.updatedAt).getTime());
    divider(new Date(repliedAt));
    const version = round.resultTakeId ? (byId.get(round.resultTakeId) ?? null) : null;
    const delivery = round.delivery;
    const changes = delivery?.changes ?? [];
    const total = round.notes.length;
    const fixed = round.notes.filter((item) => item.status === "replied" && !item.reviewWasMissed).length;

    thread.push({
      kind: "reply",
      id: `agent-${round.id}`,
      agent: roundAgent(round),
      when: relativeUpdated(new Date(repliedAt)),
      text:
        round.summary?.trim() ||
        (version
          ? roundSummary({
              versionLabel: version.label,
              total,
              fixed,
              resultSeconds: delivery?.resultTake?.durationSeconds ?? version.durationSeconds,
              sourceSeconds: delivery?.sourceTake.durationSeconds ?? byId.get(round.sourceTakeId)?.durationSeconds ?? null,
            })
          : `${fixed} of ${total} notes fixed.`),
      version,
      changes: status.notes.map((item) => {
        const check = round.notes.find((row) => row.id === item.id);
        const change = changes.find((row) => row.checkId === item.id);

        return {
          checkId: item.id,
          timeSeconds: item.timeSeconds,
          afterSeconds: change?.afterTimeSeconds ?? item.timeSeconds,
          title: change?.title ?? item.text,
          reply: item.reply,
          missed: Boolean(check?.reviewWasMissed),
          beforeFrameUrl: change?.beforeFrameUrl ?? null,
          afterFrameUrl: change?.afterFrameUrl ?? null,
          disputed: Boolean(check?.disputedAt),
          canDispute: round.id === latestRoundId && item.step === "done" && !check?.disputedAt,
        };
      }),
    });
  }

  const queue = review.checks
    .filter((check) => check.status === "open" && !check.reviewBatchId)
    .map((check) => ({
      id: check.id,
      takeId: check.takeId,
      versionLabel: label(check.takeId),
      timeSeconds: check.timeSeconds,
      text: check.body,
    }))
    .sort((left, right) => left.timeSeconds - right.timeSeconds);
  const live = review.rounds[0];
  const liveStatus = live ? batchStatus({ ...live, createdAt: asDate(live.createdAt).toISOString() }) : null;

  return {
    name: review.project.name,
    versions,
    latestId: review.latestTakeId,
    agent: projectAgent,
    thread,
    queue,
    active:
      live && liveStatus && liveStatus.stage !== "ready"
        ? { status: liveStatus, agent: roundAgent(live), targetLabel: targetLabel(live), sourceLabel: label(live.sourceTakeId) }
        : null,
    sendMode: review.noteSendMode,
    checks: review.checks,
    rounds: review.rounds,
    connections: review.connections,
  };
}

/** Note marks for one version: notes written on it (open = ring) and notes it fixed (filled). */
export function scrubberDots(model: PlayerModel, takeId: string): ScrubberDot[] {
  const dots = new Map<string, ScrubberDot>();

  for (const check of model.checks) {
    if (check.takeId === takeId) {
      dots.set(check.id, { id: check.id, timeSeconds: check.timeSeconds, open: check.status !== "replied" });
    }
  }

  for (const round of model.rounds) {
    if (round.resultTakeId !== takeId) {
      continue;
    }

    for (const check of round.notes) {
      if (check.status === "replied" && !dots.has(check.id)) {
        const resultTime = round.delivery?.changes.find((change) => change.checkId === check.id)?.afterTimeSeconds;
        dots.set(check.id, { id: check.id, timeSeconds: resultTime ?? check.timeSeconds, open: false });
      }
    }
  }

  return [...dots.values()].sort((left, right) => left.timeSeconds - right.timeSeconds);
}

/** "Codex · yesterday · 1:02", or "Uploaded · 10d ago · 1:08" for the original. */
export function versionByline(version: PlayerVersion): string {
  return [
    version.madeBy?.name ?? "Uploaded",
    relativeUpdated(version.createdAt),
    version.durationSeconds ? formatTimestamp(version.durationSeconds) : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** File extension for the Download button: "MP4", "MOV". */
export function fileExtension(version: PlayerVersion): string {
  const fromName = version.filename.split(".").pop();

  if (fromName && fromName !== version.filename && fromName.length <= 4) {
    return fromName.toUpperCase();
  }

  return version.mediaType === "video/quicktime" ? "MOV" : version.mediaType === "video/webm" ? "WEBM" : "MP4";
}

export function mediaKindLabel(mediaType: string): string {
  const known: Record<string, string> = {
    "video/mp4": "MPEG-4 video",
    "video/quicktime": "QuickTime video",
    "video/webm": "WebM video",
    "video/x-matroska": "Matroska video",
  };

  return known[mediaType] ?? (mediaType.startsWith("video/") ? "Video" : mediaType);
}

export function aspectLabel(width: number | null, height: number | null): string | null {
  if (!width || !height) {
    return null;
  }

  const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
  const divisor = gcd(width, height);
  const w = width / divisor;
  const h = height / divisor;

  // Odd encoder sizes (1080×1918) reduce to nonsense; fall back to the common shapes.
  if (w > 64 || h > 64) {
    const ratio = width / height;
    const shapes: [number, string][] = [[9 / 16, "9:16"], [4 / 5, "4:5"], [1, "1:1"], [16 / 9, "16:9"], [4 / 3, "4:3"], [3 / 4, "3:4"]];
    const nearest = shapes.reduce((best, shape) => (Math.abs(shape[0] - ratio) < Math.abs(best[0] - ratio) ? shape : best));

    return Math.abs(nearest[0] - ratio) < 0.02 ? nearest[1] : `${(Math.round(ratio * 100) / 100).toString()}:1`;
  }

  return `${w}:${h}`;
}

/** What "Copy for agent" puts on the clipboard: a line plus the handoff block with exact ids. */
export function versionHandoff(input: {
  projectName: string;
  version: PlayerVersion;
  reel: { id: string; slug: string } | null;
}): string {
  const block = [
    "--- agentvideo-handoff v1 ---",
    `take_id: ${input.version.id}`,
    input.reel ? `reel_id: ${input.reel.id}` : null,
    input.reel ? `reel_slug: ${input.reel.slug}` : null,
    `project_name: ${input.projectName}`,
    `filename: ${input.version.filename}`,
    `media_type: ${input.version.mediaType}`,
    "--- end ---",
  ].filter((line): line is string => line !== null);

  return `Use the Evie MCP connection to open ${input.version.label} of ${input.projectName}.\n\n${block.join("\n")}`;
}
