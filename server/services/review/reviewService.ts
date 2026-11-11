import type { Prisma, ReviewStep } from "@prisma/client";
import { broadcast, userChannel } from "../../lib/broadcast";
import { prisma } from "../../lib/prisma";
import { ServiceError } from "../../lib/ServiceError";
import { queueReviewFrames } from "../studio/reviewFrames";

export async function reviewTransaction<T>(
  userId: string,
  work: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  return prisma.$transaction(async (tx) => {
    // Serialize this user's rounds, replies, and disputes so concurrent sends cannot duplicate notes.
    const users = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM public.users WHERE id = ${userId}::uuid FOR UPDATE`;
    if (users.length === 0)
      throw new ServiceError("NOT_FOUND", "User was not found.");
    return work(tx);
  });
}

async function ownedTake(
  tx: Prisma.TransactionClient,
  userId: string,
  takeId: string,
) {
  const take = await tx.take.findFirst({
    where: {
      id: takeId,
      deletedAt: null,
      reel: { deletedAt: null, project: { userId } },
    },
    include: { reel: { include: { project: true } } },
  });
  if (!take) throw new ServiceError("NOT_FOUND", "Take was not found.");
  return take;
}

async function ownedBatch(
  tx: Prisma.TransactionClient,
  userId: string,
  batchId: string,
) {
  const batch = await tx.reviewBatch.findFirst({
    where: { id: batchId, userId },
  });
  if (!batch)
    throw new ServiceError("NOT_FOUND", "Review batch was not found.");
  return batch;
}

export async function notifyReview(userId: string, projectId: string) {
  await broadcast(userChannel(userId), "ProjectReviewUpdated", {
    projectId,
    updatedAt: new Date().toISOString(),
  });
}

async function refreshBatch(
  tx: Prisma.TransactionClient,
  userId: string,
  batchId: string,
) {
  const batch = await ownedBatch(tx, userId, batchId);
  const remaining = await tx.check.count({
    where: { reviewBatchId: batchId, status: { not: "replied" } },
  });
  return tx.reviewBatch.update({
    where: { id: batchId },
    data: {
      status:
        batch.resultTakeId !== null && remaining === 0
          ? "delivered"
          : "working",
    },
  });
}

export async function createNote(
  userId: string,
  input: { takeId: string; timeSeconds: number; text: string },
) {
  if (
    !Number.isFinite(input.timeSeconds) ||
    input.timeSeconds < 0 ||
    !input.text.trim() ||
    input.text.trim().length > 5000
  ) {
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Enter a note and a valid timestamp.",
    );
  }
  const result = await reviewTransaction(userId, async (tx) => {
    const take = await ownedTake(tx, userId, input.takeId);
    const note = await tx.check.create({
      data: {
        userId,
        takeId: take.id,
        reelId: take.reelId,
        timeSeconds: input.timeSeconds,
        body: input.text.trim(),
      },
    });
    return { note, projectId: take.reel.projectId };
  });
  await notifyReview(userId, result.projectId);
  return result.note;
}

export async function editNote(userId: string, checkId: string, text: string) {
  if (!text.trim() || text.trim().length > 5000)
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Enter a note of up to 5000 characters.",
    );
  return reviewTransaction(userId, async (tx) => {
    const note = await tx.check.findFirst({
      where: { id: checkId, userId, status: "open", reviewBatchId: null },
    });
    if (!note) throw new ServiceError("NOT_FOUND", "Open note was not found.");
    const take = await ownedTake(tx, userId, note.takeId);
    const result = await tx.check.update({
      where: { id: note.id },
      data: { body: text.trim() },
    });
    return { note: result, projectId: take.reel.projectId };
  }).then(async (result) => {
    await notifyReview(userId, result.projectId);
    return result.note;
  });
}

export async function deleteNote(userId: string, checkId: string) {
  const projectId = await reviewTransaction(userId, async (tx) => {
    const note = await tx.check.findFirst({
      where: { id: checkId, userId, status: "open", reviewBatchId: null },
    });
    if (!note) throw new ServiceError("NOT_FOUND", "Open note was not found.");
    const take = await ownedTake(tx, userId, note.takeId);
    await tx.check.delete({ where: { id: note.id } });
    return take.reel.projectId;
  });
  await notifyReview(userId, projectId);
  return { deleted: true };
}

export async function queueReviewBatch(userId: string, takeId: string) {
  const result = await reviewTransaction(userId, async (tx) => {
    const take = await ownedTake(tx, userId, takeId);
    const project = take.reel.project;
    const connection = project.agentConnectionId
      ? await tx.mcpToken.findFirst({
          where: {
            id: project.agentConnectionId,
            userId,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        })
      : null;
    if (!connection)
      throw new ServiceError(
        "FAILED_PRECONDITION",
        "Choose an active connection for this project before sending notes.",
      );
    const failed = await tx.reviewBatch.findFirst({
      where: { userId, projectId: project.id, status: "failed" },
      orderBy: { createdAt: "asc" },
    });
    if (failed)
      return {
        batch: await tx.reviewBatch.update({
          where: { id: failed.id },
          data: {
            status: failed.deliveryMode === "mcp" ? "queued" : "sending",
          },
        }),
        projectId: project.id,
      };
    const notes = await tx.check.findMany({
      where: { takeId, userId, status: "open", reviewBatchId: null },
      orderBy: { timeSeconds: "asc" },
    });
    if (notes.length === 0) return { batch: null, projectId: project.id };
    const deliveryMode = connection.kind === "grok_bot" ? "webhook" : "mcp";
    const batch = await tx.reviewBatch.create({
      data: {
        userId,
        projectId: project.id,
        sourceTakeId: takeId,
        agentName: connection.name,
        agentConnectionId: connection.id,
        agentKind: connection.kind,
        deliveryMode,
        status: deliveryMode === "mcp" ? "queued" : "sending",
      },
    });
    await tx.check.updateMany({
      where: { id: { in: notes.map((note) => note.id) } },
      data: { reviewBatchId: batch.id, status: "sent", reviewStep: "pending" },
    });
    return { batch, projectId: project.id };
  });
  await notifyReview(userId, result.projectId);
  return result.batch;
}

export async function requireBatchConnection(
  userId: string,
  batchId: string,
  tokenId: string | null,
) {
  const [batch, token] = await Promise.all([
    prisma.reviewBatch.findFirst({ where: { id: batchId, userId } }),
    tokenId
      ? prisma.mcpToken.findFirst({
          where: {
            id: tokenId,
            userId,
            revokedAt: null,
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
        })
      : null,
  ]);
  if (!batch || !token || batch.agentKind !== token.kind) {
    throw new ServiceError(
      "FORBIDDEN",
      "This batch is assigned to a different connection type.",
    );
  }
  return batch;
}

export async function getReviewBatch(
  userId: string,
  batchId: string,
  tokenId: string | null,
) {
  const assigned = await requireBatchConnection(userId, batchId, tokenId);
  if (assigned.deliveryMode !== "mcp")
    throw new ServiceError("FORBIDDEN", "This batch uses webhook delivery.");
  const result = await reviewTransaction(userId, async (tx) => {
    const batch = await ownedBatch(tx, userId, batchId);
    if (batch.status === "queued")
      await tx.reviewBatch.update({
        where: { id: batchId },
        data: { status: "working" },
      });
    const take = await ownedTake(tx, userId, batch.sourceTakeId);
    const notes = await tx.check.findMany({
      where: { reviewBatchId: batchId, userId },
      orderBy: { timeSeconds: "asc" },
    });
    return {
      review_batch_id: batch.id,
      project_id: batch.projectId,
      take_id: take.id,
      reel_id: take.reelId,
      status: batch.status === "queued" ? "working" : batch.status,
      notes: notes.map((note) => ({
        check_id: note.id,
        time_seconds: note.timeSeconds,
        text: note.body,
        status: note.status,
      })),
    };
  });
  await notifyReview(userId, assigned.projectId);
  return result;
}

export async function updateReviewBatch(
  userId: string,
  input: {
    batchId: string;
    checkId?: string | null;
    step?: ReviewStep | null;
    resultTakeId?: string | null;
    summary?: string | null;
  },
) {
  const summary = input.summary?.trim();
  if (summary && summary.length > 200)
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Keep the summary to 200 characters.",
    );
  if (
    Boolean(input.checkId) !== Boolean(input.step) ||
    (input.step && !["pending", "checking", "missed"].includes(input.step))
  ) {
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Provide check_id and a valid step together.",
    );
  }
  const { batch, linked } = await reviewTransaction(userId, async (tx) => {
    const batch = await ownedBatch(tx, userId, input.batchId);
    if (summary)
      await tx.reviewBatch.update({
        where: { id: batch.id },
        data: { summary },
      });
    if (input.resultTakeId) {
      const result = await ownedTake(tx, userId, input.resultTakeId);
      if (
        result.role !== "render" ||
        result.proxyStatus === "uploading" ||
        result.reel.projectId !== batch.projectId ||
        (batch.resultTakeId && batch.resultTakeId !== result.id)
      ) {
        throw new ServiceError(
          "BAD_USER_INPUT",
          "Choose a completed render in this project. A delivered render cannot be replaced.",
        );
      }
      await tx.reviewBatch.update({
        where: { id: batch.id },
        data: { resultTakeId: result.id },
      });
    }
    if (input.checkId && input.step) {
      const note = await tx.check.findFirst({
        where: { id: input.checkId, reviewBatchId: batch.id, userId },
      });
      if (!note)
        throw new ServiceError(
          "NOT_FOUND",
          "Note was not found in this batch.",
        );
      if (note.status !== "replied")
        await tx.check.update({
          where: { id: note.id },
          data: {
            reviewStep: input.step,
            reviewWasMissed: note.reviewWasMissed || input.step === "missed",
          },
        });
    }
    return {
      batch: await refreshBatch(tx, userId, batch.id),
      linked: Boolean(input.resultTakeId) && !batch.resultTakeId,
    };
  });
  await notifyReview(userId, batch.projectId);
  if (batch.status === "delivered")
    await queueReviewFrames(batch.id, "delivered");
  else if (linked) await queueReviewFrames(batch.id, "linked");
  return {
    review_batch_id: batch.id,
    status: batch.status,
    result_take_id: batch.resultTakeId,
  };
}

export async function recordCheckReply(
  userId: string,
  input: {
    reelId: string;
    checkId: string;
    reply: string;
    title?: string | null;
    resultTimeSeconds?: number | null;
    footageTakeId?: string | null;
    timeSeconds?: number | null;
    context?: string | null;
  },
) {
  if (!input.reply.trim() || input.reply.trim().length > 5000)
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Enter a reply of up to 5000 characters.",
    );
  if (
    input.timeSeconds != null &&
    (!Number.isFinite(input.timeSeconds) || input.timeSeconds < 0)
  )
    throw new ServiceError("BAD_USER_INPUT", "Enter a valid timestamp.");
  const title = input.title?.trim() || null;
  if (title && title.length > 60)
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Keep the title to 60 characters.",
    );
  if (
    input.resultTimeSeconds != null &&
    (!Number.isFinite(input.resultTimeSeconds) || input.resultTimeSeconds < 0)
  )
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Enter a valid result timestamp.",
    );
  const result = await reviewTransaction(userId, async (tx) => {
    const note = await tx.check.findFirst({
      where: { id: input.checkId, reelId: input.reelId, userId },
    });
    if (!note) throw new ServiceError("NOT_FOUND", "Check was not found.");
    const take = await ownedTake(tx, userId, note.takeId);
    const followup = await tx.check.findFirst({
      where: { parentCheckId: note.id, userId },
    });
    const check = await tx.check.update({
      where: { id: note.id },
      data: {
        reply: input.reply.trim(),
        // A second call without them keeps what the first call sent.
        ...(title ? { replyTitle: title } : {}),
        ...(input.resultTimeSeconds != null
          ? { resultTimeSeconds: input.resultTimeSeconds }
          : {}),
        status: "replied",
        reviewStep: "done",
        repliedAt: new Date(),
        disputedAt: followup ? note.disputedAt : null,
        recheckedAt:
          note.disputedAt || note.parentCheckId || note.reviewWasMissed
            ? new Date()
            : note.recheckedAt,
      },
    });
    if (input.footageTakeId && input.timeSeconds != null) {
      const footage = await ownedTake(tx, userId, input.footageTakeId);
      if (
        footage.role !== "footage" ||
        take.role !== "render" ||
        footage.reelId !== take.reelId
      )
        throw new ServiceError(
          "BAD_USER_INPUT",
          "Choose source footage and a render on the same reel.",
        );
      await tx.footageUsage.create({
        data: {
          userId,
          footageTakeId: footage.id,
          renderTakeId: take.id,
          checkId: check.id,
          timeSeconds: input.timeSeconds,
          context: input.context?.trim() || null,
        },
      });
    }
    const before = check.reviewBatchId
      ? await ownedBatch(tx, userId, check.reviewBatchId)
      : null;
    const batch = check.reviewBatchId
      ? await refreshBatch(tx, userId, check.reviewBatchId)
      : null;
    return {
      check,
      projectId: take.reel.projectId,
      delivered:
        batch?.status === "delivered" && before?.status !== "delivered",
    };
  });
  await notifyReview(userId, result.projectId);
  if (result.delivered && result.check.reviewBatchId)
    await queueReviewFrames(result.check.reviewBatchId, "delivered");
  return {
    check_id: result.check.id,
    reel_id: result.check.reelId,
    take_id: result.check.takeId,
    status: result.check.status,
  };
}

export async function disputeReply(
  userId: string,
  checkId: string,
  targetTakeId?: string,
) {
  const result = await reviewTransaction(userId, async (tx) => {
    const note = await tx.check.findFirst({
      where: { id: checkId, userId, status: "replied" },
    });
    if (!note)
      throw new ServiceError("NOT_FOUND", "Replied note was not found.");
    const source = await ownedTake(tx, userId, note.takeId);
    const target = targetTakeId
      ? await ownedTake(tx, userId, targetTakeId)
      : source;
    if (target.reel.projectId !== source.reel.projectId)
      throw new ServiceError(
        "BAD_USER_INPUT",
        "Choose a version in this project.",
      );
    if (!note.disputedAt) {
      await tx.check.update({
        where: { id: note.id },
        data: { disputedAt: new Date() },
      });
      await tx.check.create({
        data: {
          userId,
          reelId: target.reelId,
          takeId: target.id,
          timeSeconds: note.timeSeconds,
          body: note.body,
          parentCheckId: note.id,
        },
      });
    }
    return { id: note.id, projectId: source.reel.projectId };
  });
  await notifyReview(userId, result.projectId);
  return { checkId: result.id };
}
