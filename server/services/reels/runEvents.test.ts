import { describe, expect, it, vi, beforeEach } from 'vitest'

const prismaMock = vi.hoisted(() => ({
  runEvent: {
    updateMany: vi.fn(),
    create: vi.fn(),
    findMany: vi.fn(),
  },
  conversation: {
    findFirst: vi.fn(),
  },
  sourceClip: {
    update: vi.fn(),
  },
  $transaction: vi.fn(),
}))

const broadcastMock = vi.hoisted(() => ({
  broadcastRunEventRecorded: vi.fn(),
  broadcastSourceClipUpdated: vi.fn(),
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

vi.mock('../../lib/broadcast', () => broadcastMock)

vi.mock('../uploads/mediaUploadService', () => ({
  resolveMediaReadUrl: vi.fn(async (key: string) => `https://media.test/${key}`),
}))

import {
  loadRail,
  recordRunEvent,
  transitionClip,
} from './runEvents'

describe('runEvents', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('recordRunEvent clears existing pending rows before inserting a new pending beat', async () => {
    const created = {
      id: 'event-2',
      reelId: 'reel-1',
      runId: 'run-1',
      sourceClipId: null,
      versionId: null,
      kind: 'clips_received',
      body: 'Got your 2 clips',
      why: null,
      author: 'agent',
      pending: true,
      occurredAt: new Date('2026-09-08T12:00:00.000Z'),
    }

    prismaMock.$transaction.mockImplementation(async (callback) =>
      callback({
        runEvent: {
          updateMany: prismaMock.runEvent.updateMany,
          create: prismaMock.runEvent.create.mockResolvedValue(created),
        },
      }),
    )

    await recordRunEvent({
      run: {
        id: 'run-1',
        reelId: 'reel-1',
      } as never,
      userId: 'user-1',
      kind: 'clips_received',
      body: 'Got your 2 clips',
      pending: true,
    })

    expect(prismaMock.runEvent.updateMany).toHaveBeenCalledWith({
      where: { reelId: 'reel-1', pending: true },
      data: { pending: false },
    })
    expect(broadcastMock.broadcastRunEventRecorded).toHaveBeenCalledTimes(1)
  })

  it('loadRail merges beats and chat in chronological order', async () => {
    prismaMock.runEvent.findMany.mockResolvedValue([
      {
        id: 'beat-1',
        runId: 'run-1',
        body: 'Got your 1 clip',
        why: null,
        author: 'agent',
        pending: true,
        sourceClipId: null,
        versionId: null,
        occurredAt: new Date('2026-09-08T12:00:01.000Z'),
      },
    ])

    prismaMock.conversation.findFirst.mockResolvedValue({
      messages: [
        {
          id: 'chat-1',
          role: 'user',
          content: 'Make it tighter',
          createdAt: new Date('2026-09-08T12:00:02.000Z'),
        },
      ],
    })

    const rail = await loadRail('reel-1')

    expect(rail).toHaveLength(2)
    expect(rail[0]?.kind).toBe('beat')
    expect(rail[1]?.kind).toBe('chat')
    expect(rail[1]?.body).toBe('Make it tighter')
  })

  it('transitionClip broadcasts once per state change', async () => {
    const clip = {
      id: 'clip-1',
      reelId: 'reel-1',
      storageKey: 'uploads/a.mp4',
      originalFilename: 'a.mp4',
      mimeType: 'video/mp4',
      kind: 'talking_head',
      durationSeconds: 12,
      sizeBytes: 1000n,
      sort: 0,
      ingestState: 'stored',
      ingestError: null,
      posterKey: null,
      bytesReceived: 1000n,
      transcript: null,
      updatedAt: new Date('2026-09-08T12:00:00.000Z'),
    }

    prismaMock.sourceClip.update.mockResolvedValue({
      ...clip,
      ingestState: 'reading',
    })

    await transitionClip({
      clip: clip as never,
      userId: 'user-1',
      state: 'reading',
    })

    expect(broadcastMock.broadcastSourceClipUpdated).toHaveBeenCalledTimes(1)
  })
})
