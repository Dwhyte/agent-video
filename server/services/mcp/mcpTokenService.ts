import type { McpConnectionKind } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { hashSecret, issueSecret, type McpActor } from './mcpIdentity'

export async function findActorBySecret(secret: string): Promise<McpActor | null> {
  const token = await prisma.mcpToken.findUnique({
    where: { secretHash: hashSecret(secret) },
  })

  if (!token || token.revokedAt || (token.expiresAt && token.expiresAt <= new Date())) {
    return null
  }

  await prisma.mcpToken.update({
    where: { id: token.id },
    data: { lastUsedAt: new Date() },
  })

  return {
    userId: token.userId,
    tokenId: token.id,
    tokenName: token.name,
  }
}

export async function listMcpTokens(userId: string) {
  const tokens = await prisma.mcpToken.findMany({
    where: { userId, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
    orderBy: { createdAt: 'desc' },
  })

  return tokens.map((token) => ({
    id: token.id,
    name: token.name,
    kind: token.kind,
    note: token.note,
    createdAt: token.createdAt,
    lastUsedAt: token.lastUsedAt,
  }))
}

export async function createMcpToken(
  userId: string,
  input: {
    name: string
    kind: McpConnectionKind
    note?: string | null
    replaces?: string | null
  },
): Promise<{ id: string; secret: string; kind: McpConnectionKind; name: string }> {
  const name = input.name.trim()

  if (name === '') {
    throw new ServiceError('BAD_USER_INPUT', 'Name is required.')
  }

  const secret = issueSecret()
  const note = input.note?.trim() || null

  const created = await prisma.$transaction(async (tx) => {
    const token = await tx.mcpToken.create({
      data: {
        userId,
        name,
        kind: input.kind,
        note,
        secretHash: hashSecret(secret),
      },
    })

    if (input.replaces) {
      const existing = await tx.mcpToken.findFirst({
        where: { id: input.replaces, userId, revokedAt: null },
      })

      if (!existing) {
        throw new ServiceError('NOT_FOUND', 'Connection was not found.')
      }

      await tx.mcpToken.update({
        where: { id: existing.id },
        data: { revokedAt: new Date() },
      })

      // Reconnecting is the same agent with a new key: projects keep it, and rounds still in
      // flight stay assigned to it. Delivered rounds keep the connection they actually used.
      await tx.project.updateMany({
        where: { userId, agentConnectionId: existing.id },
        data: { agentConnectionId: token.id },
      })
      await tx.reviewBatch.updateMany({
        where: { userId, agentConnectionId: existing.id, status: { not: 'delivered' } },
        data: { agentConnectionId: token.id },
      })
    }

    return token
  })

  return {
    id: created.id,
    secret,
    kind: created.kind,
    name: created.name,
  }
}

export async function updateMcpToken(
  userId: string,
  input: { id: string; name: string; note?: string | null },
): Promise<{ id: string; name: string; note: string | null }> {
  const existing = await prisma.mcpToken.findFirst({
    where: { id: input.id, userId, revokedAt: null },
  })

  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Connection was not found.')
  }

  const name = input.name.trim()

  if (name === '') {
    throw new ServiceError('BAD_USER_INPUT', 'Name is required.')
  }

  const updated = await prisma.mcpToken.update({
    where: { id: existing.id },
    data: {
      name,
      note: input.note?.trim() || null,
    },
  })

  return {
    id: updated.id,
    name: updated.name,
    note: updated.note,
  }
}

export async function revokeMcpToken(userId: string, tokenId: string): Promise<void> {
  const existing = await prisma.mcpToken.findFirst({
    where: { id: tokenId, userId, revokedAt: null },
  })

  if (!existing) {
    throw new ServiceError('NOT_FOUND', 'Connection was not found.')
  }

  await prisma.mcpToken.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  })
}
