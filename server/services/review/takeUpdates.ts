import {
  broadcastToChannels,
  reelChannel,
  userChannel,
} from "../../lib/broadcast";
import { prisma } from "../../lib/prisma";

export async function publishTakeUpdated(takeId: string) {
  const take = await prisma.take.findUnique({
    where: { id: takeId },
    include: { reel: { include: { project: true } } },
  });
  if (!take || take.deletedAt || take.reel.deletedAt) return;
  await broadcastToChannels(
    [userChannel(take.reel.project.userId), reelChannel(take.reelId)],
    "TakeUpdated",
    {
      takeId: take.id,
      reelId: take.reelId,
      projectId: take.reel.projectId,
      proxyStatus: take.proxyStatus,
      shadowAttempt: take.shadowAttempt,
      encodeError: take.encodeError,
      durationSeconds: take.durationSeconds,
      width: take.width,
      height: take.height,
      posterR2Key: take.posterR2Key,
      updatedAt: take.updatedAt.toISOString(),
    },
  );
}
