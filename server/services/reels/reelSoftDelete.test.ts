import { describe, expect, it, vi, beforeEach } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  reel: {
    findMany: vi.fn(),
    findFirst: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

import {
  forceDeleteReel,
  listDeletedReelsForUser,
  listReelsForUser,
  restoreReel,
  softDeleteReel,
} from './reelService'

describe('reel soft delete', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('listReelsForUser excludes trashed reels', async () => {
    prismaMock.reel.findMany.mockResolvedValue([])

    await listReelsForUser('user-1')

    expect(prismaMock.reel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', deletedAt: null },
      }),
    )
  })

  it('listDeletedReelsForUser returns only trashed reels', async () => {
    prismaMock.reel.findMany.mockResolvedValue([])

    await listDeletedReelsForUser('user-1')

    expect(prismaMock.reel.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', deletedAt: { not: null } },
        orderBy: { deletedAt: 'desc' },
      }),
    )
  })

  it('softDeleteReel sets deletedAt for owned active reel', async () => {
    prismaMock.reel.findFirst.mockResolvedValue({ id: 'reel-1' })
    prismaMock.reel.update.mockResolvedValue({})

    const result = await softDeleteReel('user-1', 'reel-1')

    expect(result).toEqual({ id: 'reel-1' })
    expect(prismaMock.reel.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'reel-1' },
        data: expect.objectContaining({ deletedAt: expect.any(Date) }),
      }),
    )
  })

  it('softDeleteReel rejects unknown reel', async () => {
    prismaMock.reel.findFirst.mockResolvedValue(null)

    await expect(softDeleteReel('user-1', 'reel-missing')).rejects.toMatchObject(
      { code: 'NOT_FOUND' },
    )
  })

  it('restoreReel clears deletedAt for trashed reel', async () => {
    prismaMock.reel.findFirst.mockResolvedValue({ id: 'reel-1' })
    prismaMock.reel.update.mockResolvedValue({})

    const result = await restoreReel('user-1', 'reel-1')

    expect(result).toEqual({ id: 'reel-1' })
    expect(prismaMock.reel.update).toHaveBeenCalledWith({
      where: { id: 'reel-1' },
      data: { deletedAt: null },
    })
  })

  it('forceDeleteReel hard-deletes only trashed reels', async () => {
    prismaMock.reel.findFirst.mockResolvedValue({ id: 'reel-1' })
    prismaMock.reel.delete.mockResolvedValue({})

    const result = await forceDeleteReel('user-1', 'reel-1')

    expect(result).toEqual({ id: 'reel-1' })
    expect(prismaMock.reel.delete).toHaveBeenCalledWith({ where: { id: 'reel-1' } })
  })

  it('forceDeleteReel rejects active reel', async () => {
    prismaMock.reel.findFirst.mockResolvedValue(null)

    await expect(forceDeleteReel('user-1', 'reel-1')).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })
})
