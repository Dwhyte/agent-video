import { describe, expect, it, vi, beforeEach } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  legacyReel: {
    findFirst: vi.fn(),
  },
  version: {
    create: vi.fn(),
  },
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

import { applyMappedPinRevision } from './applyMappedPinRevision'

describe('applyMappedPinRevision', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('does not write a version when the pin is unmappable', async () => {
    prismaMock.legacyReel.findFirst.mockResolvedValue({
      id: 'reel-1',
      sourceClips: [],
      versions: [
        {
          id: 'version-1',
          versionNumber: 1,
          composition: {
            schema: 1,
            meta: { fps: 30, width: 1080, height: 1920, durationSeconds: 30 },
            tracks: {
              picture: [],
              caption: [],
              overlay: [],
              audio: [],
            },
          },
        },
      ],
    })

    const result = await applyMappedPinRevision('user-1', {
      reelId: 'reel-1',
      actionTag: 'remove_broll',
      timestampStart: 999,
    })

    expect(result).toMatchObject({ ok: true, status: 'unmapped' })
    expect(prismaMock.version.create).not.toHaveBeenCalled()
  })
})
