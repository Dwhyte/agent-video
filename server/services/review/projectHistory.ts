/**
 * The project's version timeline, newest first: an in-progress row while the agent works on the
 * next version, then every delivered version, then the Original.
 *
 * Pure so it can be tested without a database; projectReview feeds it rows it already loaded.
 */

export type HistoryState = "working" | "latest" | "earlier" | "original";

export type ProjectHistoryEntry = {
  /** Take id, or the review batch id for the in-progress row. */
  id: string;
  takeId: string | null;
  label: string;
  state: HistoryState;
  createdAt: string;
  durationSeconds: number | null;
  /** Notes in the round that made this version (or that the agent is working on). */
  noteCount: number;
  fixedCount: number;
};

type HistoryTake = { id: string; createdAt: Date; durationSeconds: number | null };
type HistoryBatch = { id: string; status: string; resultTakeId: string | null; createdAt: Date };
type HistoryCheck = { reviewBatchId: string | null; status: string; disputedAt: Date | null };

const ACTIVE = new Set(["queued", "sending", "working"]);

export function buildProjectHistory(input: {
  original: HistoryTake | null;
  /** Delivered renders, oldest first. Their order gives V1, V2, … */
  renders: HistoryTake[];
  batches: HistoryBatch[];
  checks: HistoryCheck[];
}): ProjectHistoryEntry[] {
  const { original, renders, batches, checks } = input;

  const counts = (batchId: string | null) => {
    const notes = batchId ? checks.filter((check) => check.reviewBatchId === batchId) : [];

    return {
      noteCount: notes.length,
      fixedCount: notes.filter((check) => check.status === "replied" && !check.disputedAt).length,
    };
  };

  const entries: ProjectHistoryEntry[] = [];
  const active = batches
    .filter((batch) => ACTIVE.has(batch.status) && !batch.resultTakeId)
    .sort((left, right) => right.createdAt.getTime() - left.createdAt.getTime())[0];

  if (active) {
    entries.push({
      id: active.id,
      takeId: null,
      label: `V${renders.length + 1}`,
      state: "working",
      createdAt: active.createdAt.toISOString(),
      durationSeconds: null,
      ...counts(active.id),
    });
  }

  for (let index = renders.length - 1; index >= 0; index -= 1) {
    const take = renders[index]!;
    const batch = batches.find((item) => item.resultTakeId === take.id) ?? null;

    entries.push({
      id: take.id,
      takeId: take.id,
      label: `V${index + 1}`,
      state: index === renders.length - 1 ? "latest" : "earlier",
      createdAt: take.createdAt.toISOString(),
      durationSeconds: take.durationSeconds,
      ...counts(batch?.id ?? null),
    });
  }

  if (original) {
    entries.push({
      id: original.id,
      takeId: original.id,
      label: "Original",
      state: "original",
      createdAt: original.createdAt.toISOString(),
      durationSeconds: original.durationSeconds,
      noteCount: 0,
      fixedCount: 0,
    });
  }

  return entries;
}
