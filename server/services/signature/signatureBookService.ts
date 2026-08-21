import type { Prisma } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'

const EMPTY_BLOCKS: Prisma.InputJsonValue = []

export async function ensureHouseSignatureBook(userId: string) {
  const existing = await prisma.signatureBook.findUnique({
    where: {
      ownerType_ownerId: {
        ownerType: 'user',
        ownerId: userId,
      },
    },
  })

  if (existing) {
    return existing
  }

  return prisma.signatureBook.create({
    data: {
      ownerType: 'user',
      ownerId: userId,
      mode: null,
      blocks: EMPTY_BLOCKS,
    },
  })
}

export async function getHouseSignatureBook(userId: string) {
  return ensureHouseSignatureBook(userId)
}

export async function upsertHouseSignatureBook(
  userId: string,
  blocks: Prisma.InputJsonValue,
) {
  await ensureHouseSignatureBook(userId)

  return prisma.signatureBook.upsert({
    where: {
      ownerType_ownerId: {
        ownerType: 'user',
        ownerId: userId,
      },
    },
    create: {
      ownerType: 'user',
      ownerId: userId,
      mode: null,
      blocks,
    },
    update: {
      blocks,
    },
  })
}

export function serializeSignatureBook(
  book: Awaited<ReturnType<typeof getHouseSignatureBook>>,
) {
  return {
    id: book.id,
    ownerType: book.ownerType,
    ownerId: book.ownerId,
    mode: book.mode,
    blocks: book.blocks,
    createdAt: book.createdAt,
    updatedAt: book.updatedAt,
  }
}
