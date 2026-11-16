import type { inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "agentvideo/trpc";

export type HomeProject = inferRouterOutputs<AppRouter>["studio"]["listProjects"][number];

export type HomeTabId = "all" | "needs-you" | "with-agent" | "posted";

export type HomeStatus = {
  /** Agent logo kind, when the line is about an agent. */
  agentKind: string | null;
  /** Colored dot, when the line is about the user. */
  dot: "warn" | "ok" | "bad" | null;
  text: string;
  muted: boolean;
  /** 0..1 while an agent is working: thin progress line along the cover. */
  progress: number | null;
  bucket: "needs-you" | "with-agent" | null;
};

const SEEN_KEY = "evie-seen-results";

/** Which delivered versions this viewer has opened. Per-browser convenience only. */
export function useSeenResults() {
  const seen = useState<Record<string, string>>("home-seen-results", () => ({}));

  function hydrate(): void {
    try {
      const raw = localStorage.getItem(SEEN_KEY);
      seen.value = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    } catch {
      seen.value = {};
    }
  }

  function markSeen(projectId: string, takeId: string): void {
    seen.value = { ...seen.value, [projectId]: takeId };

    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(seen.value));
    } catch {
      // Private mode or blocked storage: the card just stays in Up next.
    }
  }

  return { seen, hydrate, markSeen };
}

function agentLabel(kind: string | null | undefined, fallback: string): string {
  if (kind === "chatgpt") {
    return "Codex";
  }

  if (kind === "claude") {
    return "Claude";
  }

  if (kind === "grok" || kind === "grok_bot") {
    return "Grok";
  }

  return fallback;
}

function fixedText(fixed: number, total: number): string {
  if (total === 0) {
    return "";
  }

  if (fixed === total) {
    return total === 1 ? "Note fixed." : total === 2 ? "Both notes fixed." : `All ${total} notes fixed.`;
  }

  return `${fixed} of ${total} notes fixed.`;
}

function notesLabel(count: number): string {
  return count === 1 ? "1 note" : `${count} notes`;
}

export function relativeUpdated(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  const delta = Date.now() - date.getTime();

  if (delta < minute) {
    return "Just now";
  }

  if (delta < hour) {
    const minutes = Math.floor(delta / minute);
    return minutes === 1 ? "1 min ago" : `${minutes} min ago`;
  }

  if (delta < day) {
    const hours = Math.floor(delta / hour);
    return hours === 1 ? "1h ago" : `${hours}h ago`;
  }

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const startOfDate = new Date(date);
  startOfDate.setHours(0, 0, 0, 0);
  const dayDiff = Math.round((startOfToday.getTime() - startOfDate.getTime()) / day);

  if (dayDiff === 1) {
    return "Yesterday";
  }

  if (dayDiff > 1 && dayDiff < 7) {
    return date.toLocaleDateString(undefined, { weekday: "short" });
  }

  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/**
 * One status line per project, in priority order: an agent working, an agent waiting on the
 * handoff, a new version nobody has watched, notes not sent yet, a round that failed, then the date.
 */
export function homeStatus(project: HomeProject, seenTakeId: string | undefined): HomeStatus {
  const round = project.round;
  const agentKind = round?.agentKind ?? project.agent?.kind ?? null;
  const agent = agentLabel(agentKind, round?.agentName ?? project.agent?.name ?? "Your agent");
  const base: HomeStatus = {
    agentKind: null,
    dot: null,
    text: relativeUpdated(project.updatedAt),
    muted: true,
    progress: null,
    bucket: null,
  };

  if (round?.stage === "working") {
    const uploading = round.notesTotal > 0 && round.notesFinished >= round.notesTotal;
    const step = Math.min(round.notesFinished + 1, round.notesTotal);

    return {
      ...base,
      agentKind,
      muted: false,
      text: uploading
        ? `${agent}: uploading ${round.resultLabel ?? "the new version"}`
        : `${agent}: on note ${step} of ${round.notesTotal}`,
      progress: (round.notesFinished + (round.resultTakeId ? 1 : 0)) / (round.notesTotal + 1),
      bucket: "with-agent",
    };
  }

  if (round?.stage === "waiting") {
    if (round.pushed || !round.handoffPrompt) {
      return { ...base, agentKind, muted: false, text: `Sent to ${agent}`, progress: 0, bucket: "with-agent" };
    }

    return {
      ...base,
      agentKind,
      muted: false,
      text: `${agent} is waiting for the handoff`,
      bucket: "needs-you",
    };
  }

  if (round?.stage === "ready" && round.resultTakeId && seenTakeId !== round.resultTakeId) {
    const label = round.resultLabel ?? "New version";
    const fixed = fixedText(round.notesFixed, round.notesTotal);

    return {
      ...base,
      agentKind,
      muted: false,
      text: `${agent}: ${label} is ready.${fixed ? ` ${fixed}` : ""}`,
      bucket: "needs-you",
    };
  }

  if (project.unsent.count > 0) {
    return {
      ...base,
      dot: "warn",
      muted: false,
      text: `${notesLabel(project.unsent.count)} you haven't sent`,
      bucket: "needs-you",
    };
  }

  if (round?.stage === "failed") {
    return {
      ...base,
      dot: "bad",
      muted: false,
      text: `Didn't reach ${agent}`,
      bucket: "needs-you",
    };
  }

  return base;
}
