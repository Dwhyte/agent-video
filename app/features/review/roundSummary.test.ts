import { describe, expect, it } from "vitest";
import { roundSummary } from "./roundSummary";

const base = { versionLabel: "V3", resultSeconds: 41.2, sourceSeconds: 41.7 };

describe("roundSummary", () => {
  it("says both notes are fixed and the length held", () => {
    expect(roundSummary({ ...base, total: 2, fixed: 2 })).toBe("V3 is ready. Both notes are fixed, and the total stays at 0:41.");
  });

  it("uses the single and plural forms", () => {
    expect(roundSummary({ ...base, total: 1, fixed: 1 })).toBe("V3 is ready. The note is fixed, and the total stays at 0:41.");
    expect(roundSummary({ ...base, total: 3, fixed: 3 })).toBe("V3 is ready. All 3 notes are fixed, and the total stays at 0:41.");
  });

  it("counts missed notes and reports a length change", () => {
    expect(roundSummary({ ...base, total: 2, fixed: 1, resultSeconds: 39 })).toBe("V3 is ready. 1 of 2 notes fixed. Now 0:39, was 0:41.");
  });

  it("drops the length clause when a duration is unknown", () => {
    expect(roundSummary({ ...base, total: 2, fixed: 2, resultSeconds: null })).toBe("V3 is ready. Both notes are fixed.");
  });
});
