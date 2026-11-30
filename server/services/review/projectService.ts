import type { Prisma } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { prisma } from "../../lib/prisma";
import { ServiceError } from "../../lib/ServiceError";
import { afterFrameTime } from "../studio/reviewFrames";
import { resolveMediaReadUrl } from "../uploads/mediaUploadService";
import { buildProjectHistory } from "./projectHistory";
import { notifyReview, reviewTransaction } from "./reviewService";

async function projectForUser(
  tx: Prisma.TransactionClient,
  userId: string,
  projectId: string,
) {
  const project = await tx.project.findFirst({
    where: { id: projectId, userId, deletedAt: null },
  });
  if (!project) throw new ServiceError("NOT_FOUND", "Project was not found.");
  return project;
}

async function previewUrl(take: {
  proxyStatus: string;
  proxyR2Key: string | null;
  originalR2Key: string;
  mediaType: string;
}): Promise<string | null> {
  if (take.proxyStatus === "ready" && take.proxyR2Key)
    return resolveMediaReadUrl(take.proxyR2Key);
  const direct =
    take.mediaType.startsWith("image/") ||
    take.mediaType.startsWith("audio/") ||
    take.proxyStatus === "skipped";
  if (direct && take.originalR2Key !== "")
    return resolveMediaReadUrl(take.originalR2Key);
  return null;
}

/** The prompt the user pastes into an MCP agent to start a round. */
export function reviewHandoffPrompt(batchId: string): string {
  return `Use the Evie MCP connection to call get_review_batch with review_batch_id ${batchId}. Process every note, report progress and replies, then upload and link the finished render.`;
}

export async function createReviewProject(
  userId: string,
  name: string,
  agentConnectionId?: string | null,
) {
  if (!name.trim() || name.trim().length > 255)
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Enter a project name of up to 255 characters.",
    );
  return reviewTransaction(userId, async (tx) => {
    if (
      agentConnectionId &&
      !(await tx.mcpToken.findFirst({
        where: {
          id: agentConnectionId,
          userId,
          revokedAt: null,
          OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
        },
      }))
    )
      throw new ServiceError("NOT_FOUND", "Active connection was not found.");
    return tx.project.create({
      data: {
        userId,
        name: name.trim(),
        slug: randomUUID(),
        agentConnectionId,
      },
    });
  });
}

export async function setProjectAgent(
  userId: string,
  projectId: string,
  connectionId: string,
) {
  const result = await reviewTransaction(userId, async (tx) => {
    await projectForUser(tx, userId, projectId);
    const connection = await tx.mcpToken.findFirst({
      where: {
        id: connectionId,
        userId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
    });
    if (!connection)
      throw new ServiceError("NOT_FOUND", "Active connection was not found.");
    return tx.project.update({
      where: { id: projectId },
      data: { agentConnectionId: connection.id },
    });
  });
  await notifyReview(userId, projectId);
  return result;
}

export async function projectReview(userId: string, projectId: string) {
  const project = await prisma.project.findFirst({
    where: { id: projectId, userId, deletedAt: null },
  });
  if (!project) throw new ServiceError("NOT_FOUND", "Project was not found.");
  const [takes, checks, batches, connections, user, reel] = await Promise.all([
    prisma.take.findMany({
      where: {
        deletedAt: null,
        proxyStatus: { not: "uploading" },
        reel: { projectId, deletedAt: null },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    prisma.check.findMany({
      where: {
        userId,
        take: { deletedAt: null, reel: { projectId, deletedAt: null } },
      },
      orderBy: [{ timeSeconds: "asc" }, { createdAt: "asc" }],
    }),
    prisma.reviewBatch.findMany({
      where: { userId, projectId },
      orderBy: { createdAt: "desc" },
    }),
    prisma.mcpToken.findMany({
      where: {
        userId,
        revokedAt: null,
        OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      },
      select: { id: true, name: true, kind: true },
    }),
    prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { noteSendMode: true },
    }),
    prisma.reel.findFirst({
      where: { projectId, deletedAt: null },
      orderBy: { createdAt: "asc" },
      select: { id: true, slug: true },
    }),
  ]);
  const footage = takes.filter(
    (take) => take.role === "footage" && take.mediaType.startsWith("video/"),
  );
  const original =
    footage.find((take) => take.id === project.reelTakeId) ?? footage[0];
  const renders = takes.filter((take) => take.role === "render");
  const latest = renders.at(-1) ?? original;
  const serialize = async (take: (typeof takes)[number]) => ({
    ...take,
    sizeBytes: Number(take.sizeBytes),
    coverUrl: take.posterR2Key
      ? await resolveMediaReadUrl(take.posterR2Key)
      : take.mediaType.startsWith("image/")
        ? await resolveMediaReadUrl(take.originalR2Key)
        : null,
    mediaUrl: await previewUrl(take),
    filmstripUrl: take.filmstripR2Key ? await resolveMediaReadUrl(take.filmstripR2Key) : null,
  });
  const versionNotes = (takeId: string, label: string) => {
    if (label === "Original")
      return { noteCount: 0, fixedCount: 0, note: "Never edited" };
    const batch = batches.find((item) => item.resultTakeId === takeId);
    const notes = batch
      ? checks.filter((check) => check.reviewBatchId === batch.id)
      : [];
    const fixedCount = notes.filter(
      (check) => check.status === "replied" && !check.disputedAt,
    ).length;
    const note =
      notes.length === 0
        ? ""
        : takeId === latest?.id
          ? `${fixedCount} of ${notes.length} notes fixed`
          : `${notes.length} ${notes.length === 1 ? "note" : "notes"}`;
    return { noteCount: notes.length, fixedCount, note };
  };
  const versions = await Promise.all(
    [
      ...renders
        .map((take, index) => ({ take, label: `V${index + 1}` }))
        .reverse(),
      ...(original ? [{ take: original, label: "Original" }] : []),
    ].map(async ({ take, label }) => ({
      ...(await serialize(take)),
      label,
      isLatest: take.id === latest?.id,
      ...versionNotes(take.id, label),
    })),
  );
  const usageRows =
    latest?.role === "render"
      ? await prisma.footageUsage.findMany({
          where: { userId, renderTakeId: latest.id },
          orderBy: [{ timeSeconds: "asc" }, { id: "asc" }],
        })
      : [];
  const playable = Boolean(
    latest &&
    (latest.proxyStatus === "ready" ||
      latest.proxyStatus === "skipped" ||
      !latest.mediaType.startsWith("video/")),
  );
  // Before V1: has the picked agent touched this project over MCP yet? Drives "Codex is making V1".
  const activity =
    renders.length === 0 && project.agentConnectionId
      ? await prisma.agentCall.aggregate({
          where: {
            OR: [
              ...(reel ? [{ reelId: reel.id }] : []),
              { takeId: { in: takes.map((take) => take.id) } },
            ],
          },
          _min: { calledAt: true },
          _max: { calledAt: true },
        })
      : null;
  const agentActivity =
    activity?._min.calledAt && activity._max.calledAt
      ? {
          firstAt: activity._min.calledAt.toISOString(),
          lastAt: activity._max.calledAt.toISOString(),
        }
      : null;
  // Live round detail for the Player. Only what the agent's own MCP calls tell us:
  // get_review_batch marks pickup, begin_render_upload leaves an 'uploading' render take.
  const activeBatches = batches.filter((batch) =>
    ["queued", "sending", "working"].includes(batch.status),
  );
  const [pickups, uploading] =
    activeBatches.length === 0
      ? [[], []]
      : await Promise.all([
          Promise.all(
            activeBatches.map(async (batch) => {
              const call = await prisma.agentCall.findFirst({
                where: {
                  tool: "get_review_batch",
                  request: { path: ["review_batch_id"], equals: batch.id },
                },
                orderBy: { calledAt: "asc" },
                select: { calledAt: true },
              });
              return { batchId: batch.id, at: call?.calledAt ?? null };
            }),
          ),
          prisma.take.findMany({
            where: {
              role: "render",
              proxyStatus: "uploading",
              deletedAt: null,
              reel: { projectId, deletedAt: null },
            },
            select: { createdAt: true },
          }),
        ]);
  const roundLive = (batch: (typeof batches)[number]) => {
    if (!activeBatches.includes(batch))
      return { pickedUpAt: null, uploadStartedAt: null };
    const pickedUpAt =
      pickups.find((item) => item.batchId === batch.id)?.at ?? null;
    const upload =
      uploading
        .filter((take) => take.createdAt >= batch.createdAt)
        .map((take) => take.createdAt)
        .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;
    return {
      pickedUpAt: pickedUpAt?.toISOString() ?? null,
      uploadStartedAt: upload?.toISOString() ?? null,
    };
  };
  // Delivered rounds: one change row per note, with signed before/after stills and the footage it used.
  const delivered = batches.filter((batch) => batch.status === "delivered");
  const deliveredChecks = checks.filter((check) =>
    delivered.some((batch) => batch.id === check.reviewBatchId),
  );
  const changeUsages =
    deliveredChecks.length === 0
      ? []
      : await prisma.footageUsage.findMany({
          where: {
            userId,
            checkId: { in: deliveredChecks.map((check) => check.id) },
          },
          orderBy: { createdAt: "desc" },
          select: {
            checkId: true,
            context: true,
            timeSeconds: true,
            footageTake: { select: { filename: true } },
          },
        });
  const signed = (key: string | null) =>
    key ? resolveMediaReadUrl(key) : Promise.resolve(null);
  const deliveredDetail = new Map(
    await Promise.all(
      delivered.map(async (batch) => {
        const version =
          versions.find((item) => item.id === batch.resultTakeId) ?? null;
        const source =
          takes.find((take) => take.id === batch.sourceTakeId) ?? null;
        const changes = await Promise.all(
          deliveredChecks
            .filter((check) => check.reviewBatchId === batch.id)
            .map(async (check) => {
              const usage =
                changeUsages.find((item) => item.checkId === check.id) ?? null;
              return {
                checkId: check.id,
                timeSeconds: check.timeSeconds,
                // Where the change lands in the result: same rule the stills use.
                afterTimeSeconds: afterFrameTime(
                  check,
                  usage?.timeSeconds ?? null,
                ),
                noteBody: check.body,
                title: check.replyTitle ?? null,
                reply: check.reply,
                missed: check.reviewWasMissed,
                beforeFrameUrl: await signed(check.beforeFrameKey),
                afterFrameUrl: await signed(check.afterFrameKey),
                footage: usage
                  ? {
                      filename: usage.footageTake.filename,
                      context: usage.context,
                    }
                  : null,
              };
            }),
        );
        return [
          batch.id,
          {
            resultTake: version
              ? {
                  id: version.id,
                  versionLabel: version.label,
                  durationSeconds: version.durationSeconds,
                  posterUrl: version.coverUrl,
                  isLatest: version.isLatest,
                }
              : null,
            sourceTake: { durationSeconds: source?.durationSeconds ?? null },
            changes,
          },
        ] as const;
      }),
    ),
  );
  const newestBatch = batches[0];
  const status =
    newestBatch && ["queued", "sending", "working"].includes(newestBatch.status)
      ? ("working" as const)
      : playable
        ? ("ready" as const)
        : null;
  return {
    project,
    reel,
    versions,
    latestTakeId: latest?.id ?? null,
    status,
    checks,
    connections,
    noteSendMode: user.noteSendMode,
    agentActivity,
    usages: usageRows.map((usage) => ({
      footageTakeId: usage.footageTakeId,
      timeSeconds: usage.timeSeconds,
    })),
    assets: await Promise.all(
      takes
        .filter((take) => take.role === "footage")
        .map(async (take) => ({
          ...(await serialize(take)),
          usage:
            usageRows.find((usage) => usage.footageTakeId === take.id) ?? null,
        })),
    ),
    history: buildProjectHistory({
      original: original ?? null,
      renders,
      batches,
      checks,
    }),
    rounds: batches.map((batch) => ({
      ...batch,
      ...roundLive(batch),
      delivery: deliveredDetail.get(batch.id) ?? null,
      notes: checks.filter((check) => check.reviewBatchId === batch.id),
      handoffPrompt:
        batch.deliveryMode === "mcp" &&
        ["queued", "working"].includes(batch.status)
          ? reviewHandoffPrompt(batch.id)
          : null,
    })),
  };
}

export async function renameProject(
  userId: string,
  projectId: string,
  name: string,
) {
  const trimmed = name.trim();
  if (!trimmed || trimmed.length > 255)
    throw new ServiceError(
      "BAD_USER_INPUT",
      "Enter a project name of up to 255 characters.",
    );
  const result = await reviewTransaction(userId, async (tx) => {
    await projectForUser(tx, userId, projectId);
    return tx.project.update({
      where: { id: projectId },
      data: { name: trimmed },
    });
  });
  await notifyReview(userId, projectId);
  return result;
}

export async function deleteProject(userId: string, projectId: string) {
  const now = new Date();
  await reviewTransaction(userId, async (tx) => {
    await projectForUser(tx, userId, projectId);
    const reels = await tx.reel.findMany({
      where: { projectId, deletedAt: null },
      select: { id: true },
    });
    const reelIds = reels.map((reel) => reel.id);
    if (reelIds.length > 0) {
      await tx.take.updateMany({
        where: { reelId: { in: reelIds }, deletedAt: null },
        data: { deletedAt: now },
      });
      await tx.reel.updateMany({
        where: { id: { in: reelIds } },
        data: { deletedAt: now },
      });
    }
    await tx.project.update({
      where: { id: projectId },
      data: { deletedAt: now, coverTakeId: null, reelTakeId: null },
    });
  });
  await notifyReview(userId, projectId);
  return { deleted: true };
}

export async function changeProjectReel(
  userId: string,
  projectId: string,
  takeId: string,
  kind: "cover" | "original",
) {
  const project = await reviewTransaction(userId, async (tx) => {
    await projectForUser(tx, userId, projectId);
    const take = await tx.take.findFirst({
      where: {
        id: takeId,
        deletedAt: null,
        reel: { projectId, deletedAt: null },
      },
    });
    if (
      !take ||
      (kind === "original" &&
        (take.role !== "footage" || !take.mediaType.startsWith("video/")))
    )
      throw new ServiceError(
        "NOT_FOUND",
        "Suitable take was not found in this project.",
      );
    return tx.project.update({
      where: { id: projectId },
      data: kind === "cover" ? { coverTakeId: takeId } : { reelTakeId: takeId },
    });
  });
  await notifyReview(userId, projectId);
  return project;
}

export async function deleteProjectTakes(
  userId: string,
  projectId: string,
  takeIds: string[],
) {
  await reviewTransaction(userId, async (tx) => {
    await projectForUser(tx, userId, projectId);
    const unique = [...new Set(takeIds)];
    const takes = await tx.take.findMany({
      where: {
        id: { in: unique },
        deletedAt: null,
        reel: { projectId, deletedAt: null },
      },
    });
    if (takes.length !== unique.length)
      throw new ServiceError(
        "NOT_FOUND",
        "Take was not found in this project.",
      );
    await tx.project.updateMany({
      where: { id: projectId, coverTakeId: { in: unique } },
      data: { coverTakeId: null },
    });
    await tx.project.updateMany({
      where: { id: projectId, reelTakeId: { in: unique } },
      data: { reelTakeId: null },
    });
    await tx.take.updateMany({
      where: { id: { in: unique } },
      data: { deletedAt: new Date() },
    });
  });
  await notifyReview(userId, projectId);
  return { deleted: true };
}

export async function moveProjectTakes(
  userId: string,
  projectId: string,
  targetProjectId: string,
  takeIds: string[],
) {
  if (projectId === targetProjectId)
    throw new ServiceError("BAD_USER_INPUT", "Choose a different project.");
  await reviewTransaction(userId, async (tx) => {
    await projectForUser(tx, userId, projectId);
    await projectForUser(tx, userId, targetProjectId);
    const destination = await tx.reel.findFirst({
      where: { projectId: targetProjectId, deletedAt: null },
      orderBy: { updatedAt: "desc" },
    });
    if (!destination)
      throw new ServiceError(
        "FAILED_PRECONDITION",
        "The destination project has no reel.",
      );
    const unique = [...new Set(takeIds)];
    const takes = await tx.take.findMany({
      where: {
        id: { in: unique },
        deletedAt: null,
        reel: { projectId, deletedAt: null },
      },
    });
    if (takes.length !== unique.length)
      throw new ServiceError(
        "NOT_FOUND",
        "Take was not found in this project.",
      );
    // Review source/result links must stay within the project that owns the round.
    if (
      await tx.reviewBatch.count({
        where: {
          OR: [
            { sourceTakeId: { in: unique } },
            { resultTakeId: { in: unique } },
          ],
        },
      })
    )
      throw new ServiceError(
        "FAILED_PRECONDITION",
        "Takes used by a review round cannot be moved.",
      );
    await tx.project.updateMany({
      where: { id: projectId, coverTakeId: { in: unique } },
      data: { coverTakeId: null },
    });
    await tx.project.updateMany({
      where: { id: projectId, reelTakeId: { in: unique } },
      data: { reelTakeId: null },
    });
    await tx.check.updateMany({
      where: { takeId: { in: unique }, userId },
      data: { reelId: destination.id },
    });
    await tx.take.updateMany({
      where: { id: { in: unique } },
      data: { reelId: destination.id },
    });
  });
  await Promise.all([
    notifyReview(userId, projectId),
    notifyReview(userId, targetProjectId),
  ]);
  return { moved: true };
}

export async function trashReel(
  userId: string,
  reelId: string,
  restore = false,
) {
  const reel = await reviewTransaction(userId, async (tx) => {
    const reel = await tx.reel.findFirst({
      where: { id: reelId, project: { userId } },
    });
    if (!reel) throw new ServiceError("NOT_FOUND", "Reel was not found.");
    return tx.reel.update({
      where: { id: reel.id },
      data: { deletedAt: restore ? null : new Date() },
    });
  });
  await notifyReview(userId, reel.projectId);
  return reel;
}

// Called after each MCP tool call. Push a review refresh before V1 exists and while a review
// round is running. Otherwise this stays quiet.
export async function notifyAgentActivity(
  userId: string,
  reelId?: string | null,
  takeId?: string | null,
) {
  if (!reelId && !takeId) return;
  const reel = reelId
    ? await prisma.reel.findUnique({
        where: { id: reelId },
        select: { projectId: true },
      })
    : ((
        await prisma.take.findUnique({
          where: { id: takeId! },
          select: { reel: { select: { projectId: true } } },
        })
      )?.reel ?? null);
  if (!reel) return;
  const project = await prisma.project.findFirst({
    where: { id: reel.projectId, userId, deletedAt: null },
    select: { id: true },
  });
  if (!project) return;
  const [renders, activeRound] = await Promise.all([
    prisma.take.count({
      where: {
        role: "render",
        deletedAt: null,
        proxyStatus: { not: "uploading" },
        reel: { projectId: project.id, deletedAt: null },
      },
    }),
    prisma.reviewBatch.count({
      where: {
        userId,
        projectId: project.id,
        status: { in: ["queued", "sending", "working"] },
      },
    }),
  ]);
  // Before V1 this drives "<agent> is making V1". During a round it lets the Player show
  // begin_render_upload / complete_render_upload as they happen.
  if (renders === 0 || activeRound > 0) await notifyReview(userId, project.id);
}
