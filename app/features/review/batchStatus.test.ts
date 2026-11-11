import { describe, expect, it } from "vitest";
import { batchChip, batchStatus, type BatchInput } from "./batchStatus";

function note(id: string, timeSeconds: number, patch: Partial<BatchInput["notes"][number]> = {}): BatchInput["notes"][number] {
  return { id, timeSeconds, body: `note ${id}`, status: "sent", reviewStep: "pending", reply: null, ...patch };
}

function batch(patch: Partial<BatchInput> = {}): BatchInput {
  return {
    id: "b1",
    status: "queued",
    deliveryMode: "mcp",
    resultTakeId: null,
    pickedUpAt: null,
    uploadStartedAt: null,
    createdAt: "2026-11-08T10:00:00.000Z",
    notes: [note("a", 36), note("b", 31)],
    ...patch,
  };
}

describe("batchStatus", () => {
  it("sent but not picked up is waiting, with no progress", () => {
    const status = batchStatus(batch());

    expect(status.stage).toBe("waiting");
    expect(status.pushed).toBe(false);
    expect(status.progress).toBe(0);
    expect(status.notes.map((item) => item.id)).toEqual(["b", "a"]);
    expect(batchChip(status)).toEqual({ tone: "waiting", text: "Waiting" });
  });

  it("a webhook round in flight is waiting and marked as pushed", () => {
    const status = batchStatus(batch({ status: "sending", deliveryMode: "webhook" }));

    expect(status.stage).toBe("waiting");
    expect(status.pushed).toBe(true);
  });

  it("get_review_batch starts working with every note pending", () => {
    const status = batchStatus(batch({ status: "working", pickedUpAt: "2026-11-08T10:01:00.000Z" }));

    expect(status.stage).toBe("working");
    expect(status.pickedUpAt).toBe("2026-11-08T10:01:00.000Z");
    expect(status.notes.every((item) => item.step === "pending")).toBe(true);
    expect(status.stepsTotal).toBe(3);
    expect(status.progress).toBe(0);
    expect(status.current).toBeNull();
    expect(batchChip(status)).toEqual({ tone: "working", text: "0 of 2" });
  });

  it("update_review_batch steps and record_check_reply drive each note", () => {
    const status = batchStatus(batch({
      status: "working",
      notes: [
        note("b", 31, { status: "replied", reviewStep: "done", reply: "Held it 12 frames." }),
        note("a", 36, { reviewStep: "checking" }),
      ],
    }));

    expect(status.notes.map((item) => item.step)).toEqual(["done", "checking"]);
    expect(status.notes[0]?.reply).toBe("Held it 12 frames.");
    expect(status.current?.id).toBe("a");
    expect(status.notesDone).toBe(1);
    expect(status.progress).toBeCloseTo(1 / 3);
    expect(batchChip(status)).toEqual({ tone: "working", text: "1 of 2" });
  });

  it("a missed step stays visible, is not done, but counts as finished", () => {
    const status = batchStatus(batch({ status: "working", notes: [note("a", 1, { reviewStep: "missed" }), note("b", 2, { reviewStep: "checking" })] }));

    expect(status.notes[0]?.step).toBe("missed");
    expect(status.notesDone).toBe(0);
    expect(status.notesFinished).toBe(1);
    expect(status.progress).toBeCloseTo(1 / 3);
    expect(status.upload).toBe("pending");
  });

  it("upload goes active once every note is finished, before begin_render_upload", () => {
    const status = batchStatus(batch({
      status: "working",
      notes: [note("a", 1, { status: "replied", reply: "Done" }), note("b", 2, { reviewStep: "missed" })],
    }));

    expect(status.upload).toBe("active");
    expect(status.progress).toBeCloseTo(2 / 3);
  });

  it("begin_render_upload makes the upload active", () => {
    const status = batchStatus(batch({
      status: "working",
      uploadStartedAt: "2026-11-08T10:05:00.000Z",
      notes: [note("a", 1, { status: "replied", reply: "Done" })],
    }));

    expect(status.upload).toBe("active");
    expect(status.progress).toBe(0.5);
    expect(batchChip(status)).toEqual({ tone: "working", text: "Uploading" });
  });

  it("a linked result take counts the upload as done while replies are still missing", () => {
    const status = batchStatus(batch({ status: "working", resultTakeId: "t4", notes: [note("a", 1, { reviewStep: "checking" })] }));

    expect(status.stage).toBe("working");
    expect(status.upload).toBe("done");
    expect(status.stepsDone).toBe(1);
  });

  it("delivered is ready and shows no chip", () => {
    const status = batchStatus(batch({
      status: "delivered",
      resultTakeId: "t4",
      notes: [note("a", 1, { status: "replied", reply: "Done" })],
    }));

    expect(status.stage).toBe("ready");
    expect(status.progress).toBe(1);
    expect(batchChip(status)).toBeNull();
  });

  it("a failed delivery is reported, not hidden", () => {
    const status = batchStatus(batch({ status: "failed", deliveryMode: "webhook" }));

    expect(status.stage).toBe("failed");
    expect(batchChip(status)).toEqual({ tone: "failed", text: "Not sent" });
  });

  it("no round means no chip", () => {
    expect(batchChip(null)).toBeNull();
  });
});
