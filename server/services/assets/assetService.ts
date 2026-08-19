import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { resolveMediaReadUrl } from '../uploads/mediaUploadService'

export async function listAssetsForUser(userId: string) {
  return prisma.asset.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
  })
}

export async function createAssetFromUpload(
  userId: string,
  input: {
    storageKey: string
    sourceReelId?: string | null
    tags?: string[]
    caption?: string | null
  },
) {
  return prisma.asset.create({
    data: {
      userId,
      storageKey: input.storageKey,
      sourceReelId: input.sourceReelId ?? null,
      tags: input.tags?.length ? input.tags : ['upload'],
      caption: input.caption ?? null,
    },
  })
}

export async function setAssetExcluded(
  userId: string,
  assetId: string,
  excludedFromBank: boolean,
) {
  const asset = await prisma.asset.findFirst({
    where: { id: assetId, userId },
  })

  if (!asset) {
    throw new ServiceError('NOT_FOUND', 'Asset not found.')
  }

  return prisma.asset.update({
    where: { id: assetId },
    data: { excludedFromBank },
  })
}

export async function serializeAsset(
  asset: Awaited<ReturnType<typeof listAssetsForUser>>[number],
) {
  return {
    id: asset.id,
    storageKey: asset.storageKey,
    url: await resolveMediaReadUrl(asset.storageKey),
    tags: asset.tags,
    caption: asset.caption,
    excludedFromBank: asset.excludedFromBank,
    sourceReelId: asset.sourceReelId,
    createdAt: asset.createdAt,
  }
}
