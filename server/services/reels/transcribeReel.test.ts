import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('../ai/groqWhisper', () => ({
  isGroqConfigured: vi.fn(() => true),
}))

const tasksMock = vi.hoisted(() => ({
  trigger: vi.fn(),
}))

vi.mock('@trigger.dev/sdk', () => ({
  tasks: tasksMock,
}))

vi.mock('./transcribeProgress', () => ({
  createTranscribeRun: vi.fn(async () => ({
    id: 'run-1',
    reelId: 'reel-1',
    status: 'queued',
    headline: 'Transcribing…',
  })),
}))

const prismaMock = vi.hoisted(() => ({
  legacyReel: {
    findFirst: vi.fn(),
  },
}))

vi.mock('../../lib/prisma', () => ({
  prisma: prismaMock,
}))

import { startTranscribe } from './transcribeReel'

describe('startTranscribe', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('triggers transcribe-reel for owned reels with talking-head clips', async () => {
    prismaMock.legacyReel.findFirst.mockResolvedValue({
      id: 'reel-1',
      status: 'ready',
      sourceClips: [{ id: 'clip-1' }],
    })

    const result = await startTranscribe('user-1', 'reel-1')

    expect(result).toEqual({
      reelId: 'reel-1',
      runId: 'run-1',
      triggered: true,
    })
    expect(tasksMock.trigger).toHaveBeenCalledWith(
      'transcribe-reel',
      { reelId: 'reel-1', userId: 'user-1', runId: 'run-1' },
      { idempotencyKey: 'transcribe:reel-1:run-1' },
    )
  })
})
