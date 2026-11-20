import { describe, expect, it } from "vitest";
import { historyRows, projectHeadline } from "./historyView";

type Entry = Parameters<typeof historyRows>[0][number];

const today = new Date().toISOString();
const entry = (patch: Partial<Entry>): Entry => ({
  id: "x",
  takeId: "x",
  label: "V1",
  state: "earlier",
  createdAt: today,
  durationSeconds: 38,
  noteCount: 0,
  fixedCount: 0,
  ...patch,
});

describe("historyRows", () => {
  it("writes each row the way the timeline shows it", () => {
    const rows = historyRows([
      entry({ id: "v3", label: "V3", state: "latest", noteCount: 3, fixedCount: 3 }),
      entry({ id: "v2", label: "V2", durationSeconds: 41, noteCount: 2, fixedCount: 2 }),
      entry({ id: "o", label: "Original", state: "original", durationSeconds: 42 }),
    ]);

    expect(rows.map((row) => [row.title, row.sub])).toEqual([
      ["V3 · Latest", "Today · 0:38 · 3 of 3 notes fixed"],
      ["V2", "Today · 0:41 · 2 notes"],
      ["Original", "Raw · 0:42 · Never edited"],
    ]);
  });

  it("shows the version being made without a link", () => {
    const [row] = historyRows([entry({ id: "b", takeId: null, label: "V4", state: "working", noteCount: 1 })]);

    expect(row).toMatchObject({ title: "V4", sub: "In progress · 1 note", takeId: null });
  });
});

describe("projectHeadline", () => {
  it("says the latest version is ready with its notes and length", () => {
    const headline = projectHeadline([entry({ label: "V3", state: "latest", noteCount: 3, fixedCount: 3 })], "Codex");

    expect(headline).toEqual({ tone: "ready", title: "V3 is ready", sub: "All 3 notes fixed · 0:38" });
  });

  it("counts missed notes", () => {
    const headline = projectHeadline([entry({ label: "V2", state: "latest", noteCount: 2, fixedCount: 1 })], "Codex");

    expect(headline?.sub).toBe("1 of 2 notes fixed · 0:38");
  });

  it("names the agent while it works", () => {
    const headline = projectHeadline(
      [entry({ label: "V4", state: "working", noteCount: 2 }), entry({ label: "V3", state: "latest" })],
      "Codex",
    );

    expect(headline).toEqual({ tone: "working", title: "Codex is making V4", sub: "Working on 2 notes" });
  });

  it("has nothing to say before V1", () => {
    expect(projectHeadline([entry({ label: "Original", state: "original" })], "Codex")).toBeNull();
  });
});
