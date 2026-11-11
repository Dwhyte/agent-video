/**
 * The live state of one review round, built only from what Evie actually records:
 *
 * - sendNotes                    → batch `queued` (MCP) or `sending` (webhook) → "Waiting"
 * - get_review_batch             → batch `working`, pickedUpAt               → working begins
 * - update_review_batch(step)    → note `reviewStep` checking / missed        → each note's step
 * - record_check_reply           → note `replied` + reply text                → note done
 * - begin_render_upload          → an `uploading` render take (uploadStartedAt) → "Upload V{n}" active
 * - complete_render_upload +
 *   update_review_batch(result)  → resultTakeId                               → upload done
 * - all replied + result linked  → batch `delivered`                          → ready
 *
 * No ETA and no narration. Progress = (notes finished + upload done) ÷ (notes + 1), where a
 * finished note is done or missed. "Upload V{n}" goes active once every note is finished (or
 * begin_render_upload has run) and stays active until result_take_id is linked.
 */

export type BatchStage = "waiting" | "working" | "ready" | "failed";
export type NoteStep = "pending" | "checking" | "done" | "missed";
export type UploadStep = "pending" | "active" | "done";

export type BatchInput = {
  id: string;
  status: "queued" | "sending" | "failed" | "working" | "delivered";
  deliveryMode: "mcp" | "webhook";
  resultTakeId: string | null;
  pickedUpAt?: string | null;
  uploadStartedAt?: string | null;
  createdAt: string | Date;
  notes: {
    id: string;
    timeSeconds: number;
    body: string;
    status: "open" | "sent" | "replied";
    reviewStep: "pending" | "checking" | "done" | "missed" | null;
    reply: string | null;
  }[];
};

export type BatchNoteStatus = {
  id: string;
  timeSeconds: number;
  text: string;
  step: NoteStep;
  reply: string | null;
};

export type BatchStatus = {
  id: string;
  stage: BatchStage;
  /** Webhook rounds (Grok bot) are pushed. MCP rounds need the user to paste the handoff. */
  pushed: boolean;
  notes: BatchNoteStatus[];
  upload: UploadStep;
  notesDone: number;
  /** Done or missed: the agent is finished with it either way. */
  notesFinished: number;
  notesTotal: number;
  /** Notes done plus the upload, out of notes + 1. */
  stepsDone: number;
  stepsTotal: number;
  /** 0..1 */
  progress: number;
  /** The note the agent says it is checking right now, if any. */
  current: BatchNoteStatus | null;
  pickedUpAt: string | null;
};

function noteStep(note: BatchInput["notes"][number]): NoteStep {
  if (note.status === "replied") {
    return "done";
  }

  if (note.reviewStep === "checking" || note.reviewStep === "missed") {
    return note.reviewStep;
  }

  return "pending";
}

export function batchStatus(batch: BatchInput): BatchStatus {
  const notes = [...batch.notes]
    .sort((left, right) => left.timeSeconds - right.timeSeconds)
    .map((note) => ({ id: note.id, timeSeconds: note.timeSeconds, text: note.body, step: noteStep(note), reply: note.reply }));
  const stage: BatchStage =
    batch.status === "delivered"
      ? "ready"
      : batch.status === "failed"
        ? "failed"
        : batch.status === "working"
          ? "working"
          : "waiting";
  const notesDone = notes.filter((note) => note.step === "done").length;
  const notesFinished = notes.filter((note) => note.step === "done" || note.step === "missed").length;
  const allFinished = notes.length > 0 && notesFinished === notes.length;
  const upload: UploadStep = batch.resultTakeId
    ? "done"
    : batch.uploadStartedAt || (stage === "working" && allFinished)
      ? "active"
      : "pending";
  const stepsDone = notesFinished + (upload === "done" ? 1 : 0);
  const stepsTotal = notes.length + 1;

  return {
    id: batch.id,
    stage,
    pushed: batch.deliveryMode === "webhook",
    notes,
    upload,
    notesDone,
    notesFinished,
    notesTotal: notes.length,
    stepsDone,
    stepsTotal,
    progress: stage === "ready" ? 1 : stage === "working" ? stepsDone / stepsTotal : 0,
    current: stage === "working" ? (notes.find((note) => note.step === "checking") ?? null) : null,
    pickedUpAt: batch.pickedUpAt ?? null,
  };
}

/** What the header chip says. Null when nothing is in flight (idle or ready): no chip. */
export function batchChip(status: BatchStatus | null): { tone: "waiting" | "working" | "failed"; text: string } | null {
  if (!status) {
    return null;
  }

  if (status.stage === "waiting") {
    return { tone: "waiting", text: "Waiting" };
  }

  if (status.stage === "failed") {
    return { tone: "failed", text: "Not sent" };
  }

  if (status.stage === "working") {
    if (status.upload === "active") {
      return { tone: "working", text: "Uploading" };
    }

    return { tone: "working", text: `${status.notesFinished} of ${status.notesTotal}` };
  }

  return null;
}
