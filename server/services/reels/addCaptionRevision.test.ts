import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../../lib/broadcast', () => ({
  broadcastReelVersionUpdated: vi.fn(),
  buildReelVersionUpdatedPayload: vi.fn((input) => input),
}))

const prismaMock = vi.hoisted(() => ({
  legacyReel: {
    findFirst: vi.fn(),
  },
  conversation: {
    findFirst: vi.fn(),
  },
  version: {
    create: vi.fn(),
  },
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

import { addCaptionRevision } from './addCaptionRevision'
import { normalize } from './composition'

describe('addCaptionRevision', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('adds a caption and creates the next version', async () => {
    const composition = normalize({
      schema: 1,
      fps: 30,
      size: { width: 1080, height: 1920 },
      duration: 10,
      tracks: {
        picture: [{ id: 'clip-1', sourceClipId: 'clip-1', inPoint: 0, length: 10 }],
        caption: [],
        speech: [],
        overlay: [],
        audio: [],
      },
      locked: [],
    })

    prismaMock.legacyReel.findFirst.mockResolvedValue({
      id: 'reel-1',
      userId: 'user-1',
      status: 'uploaded',
      sourceClips: [{ id: 'clip-1', durationSeconds: 10, sort: 0 }],
      versions: [
        {
          id: 'version-1',
          versionNumber: 1,
          mediaKey: 'media-key',
          composition,
        },
      ],
    })

    prismaMock.version.create.mockResolvedValue({
      id: 'version-2',
      versionNumber: 2,
    })

    const result = await addCaptionRevision('user-1', {
      reelId: 'reel-1',
      text: 'Hello world',
      start: 1,
      y: 84,
    })

    expect(result.ok).toBe(true)

    if (result.ok) {
      expect(result.caption.text).toBe('Hello world')
      expect(result.versionNumber).toBe(2)
    }

    expect(prismaMock.version.create).toHaveBeenCalledOnce()
  })
})
