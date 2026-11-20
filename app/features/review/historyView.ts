import type { ProjectReview } from "~/features/review/queries";

// Same as formatTimestamp in lib/mediaPreview; kept local so this stays a pure, testable module.
function formatTimestamp(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${(whole % 60).toString().padStart(2, "0")}`;
}

function asDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(value);
}

/** One row of the Overview's History timeline (server: projectHistory.ts). */
export type ProjectHistoryRow = {
  id: string;
  /** Opens this version in review. Null while it is still being made. */
  takeId: string | null;
  title: string;
  sub: string;
  /** "waiting" is the phone's V1 placeholder before the agent starts. */
  state: ProjectReview["history"][number]["state"] | "waiting";
};

/** The phone Overview's status line above Review. */
export type ProjectHeadline = {
  tone: "ready" | "working";
  title: string;
  sub: string;
};

export function versionWhen(value: string | Date, original: boolean, duration: number | null): string {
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

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function fixedPhrase(fixed: number, total: number): string {
  if (fixed < total) {
    return `${fixed} of ${total} notes fixed`;
  }

  if (total === 1) {
    return "Note fixed";
  }

  return total === 2 ? "Both notes fixed" : `All ${total} notes fixed`;
}

export function historyRows(history: ProjectReview["history"]): ProjectHistoryRow[] {
  return history.map((entry) => {
    const original = entry.state === "original";

    if (entry.state === "working") {
      return {
        id: entry.id,
        takeId: null,
        title: entry.label,
        sub: entry.noteCount > 0 ? `In progress · ${plural(entry.noteCount, "note", "notes")}` : "In progress",
        state: entry.state,
      };
    }

    const notes = original
      ? "Never edited"
      : entry.noteCount === 0
        ? ""
        : entry.state === "latest"
          ? `${entry.fixedCount} of ${entry.noteCount} notes fixed`
          : plural(entry.noteCount, "note", "notes");
    const when = versionWhen(entry.createdAt, original, entry.durationSeconds);

    return {
      id: entry.id,
      takeId: entry.takeId,
      title: entry.state === "latest" ? `${entry.label} · Latest` : entry.label,
      sub: [when, notes].filter((part) => part !== "").join(" · "),
      state: entry.state,
    };
  });
}

export function projectHeadline(history: ProjectReview["history"], agentName: string | null): ProjectHeadline | null {
  const working = history.find((entry) => entry.state === "working");
  const latest = history.find((entry) => entry.state === "latest");

  if (working) {
    return {
      tone: "working",
      title: `${agentName ?? "Your agent"} is making ${working.label}`,
      sub: working.noteCount > 0 ? `Working on ${plural(working.noteCount, "note", "notes")}` : "Working on it",
    };
  }

  if (!latest) {
    return null;
  }

  const length = latest.durationSeconds == null ? "" : formatTimestamp(latest.durationSeconds);
  const notes = latest.noteCount > 0 ? fixedPhrase(latest.fixedCount, latest.noteCount) : "";

  return {
    tone: "ready",
    title: `${latest.label} is ready`,
    sub: [notes, length].filter((part) => part !== "").join(" · "),
  };
}
