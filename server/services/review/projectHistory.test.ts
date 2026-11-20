import { describe, expect, it } from "vitest";
import { buildProjectHistory } from "./projectHistory";

const at = (day: number) => new Date(Date.UTC(2026, 10, day));
const take = (id: string, day: number, durationSeconds: number | null = 40) => ({ id, createdAt: at(day), durationSeconds });
const replied = (reviewBatchId: string) => ({ reviewBatchId, status: "replied", disputedAt: null });
const open = (reviewBatchId: string) => ({ reviewBatchId, status: "open", disputedAt: null });

describe("buildProjectHistory", () => {
  it("lists versions newest first and ends with the Original", () => {
    const history = buildProjectHistory({
      original: take("orig", 1, 42),
      renders: [take("v1", 2), take("v2", 3), take("v3", 4)],
      batches: [
        { id: "b2", status: "delivered", resultTakeId: "v2", createdAt: at(2) },
        { id: "b3", status: "delivered", resultTakeId: "v3", createdAt: at(3) },
      ],
      checks: [replied("b2"), replied("b2"), replied("b3"), replied("b3"), replied("b3")],
    });

    expect(history.map((entry) => [entry.label, entry.state, entry.noteCount, entry.fixedCount])).toEqual([
      ["V3", "latest", 3, 3],
      ["V2", "earlier", 2, 2],
      ["V1", "earlier", 0, 0],
      ["Original", "original", 0, 0],
    ]);
  });

  it("does not count disputed or unanswered notes as fixed", () => {
    const history = buildProjectHistory({
      original: take("orig", 1),
      renders: [take("v1", 2)],
      batches: [{ id: "b1", status: "delivered", resultTakeId: "v1", createdAt: at(1) }],
      checks: [replied("b1"), open("b1"), { reviewBatchId: "b1", status: "replied", disputedAt: at(3) }],
    });

    expect(history[0]).toMatchObject({ label: "V1", noteCount: 3, fixedCount: 1 });
  });

  it("puts the round in progress on top as the next version", () => {
    const history = buildProjectHistory({
      original: take("orig", 1),
      renders: [take("v1", 2)],
      batches: [
        { id: "old", status: "delivered", resultTakeId: "v1", createdAt: at(1) },
        { id: "now", status: "working", resultTakeId: null, createdAt: at(3) },
      ],
      checks: [open("now"), open("now")],
    });

    expect(history[0]).toMatchObject({ id: "now", takeId: null, label: "V2", state: "working", noteCount: 2 });
    expect(history[1]).toMatchObject({ label: "V1", state: "latest" });
  });

  it("is just the Original before the first cut", () => {
    const history = buildProjectHistory({ original: take("orig", 1), renders: [], batches: [], checks: [] });

    expect(history).toEqual([expect.objectContaining({ label: "Original", state: "original" })]);
  });
});
