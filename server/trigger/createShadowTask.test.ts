import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ findUnique: vi.fn(), updateMany: vi.fn(), encode: vi.fn(), publish: vi.fn() }))
vi.mock('@trigger.dev/sdk', () => ({ task: (definition: unknown) => definition, logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn() } }))
vi.mock('../lib/prisma', () => ({ prisma: { take: { findUnique: mocks.findUnique, updateMany: mocks.updateMany } } }))
vi.mock('../services/studio/shadowEncode', () => ({ runShadowEncodeForTake: mocks.encode }))
vi.mock('../services/review/takeUpdates', () => ({ publishTakeUpdated: mocks.publish }))
import { createShadowTask } from './createShadowTask'
const run = (createShadowTask as unknown as { run: (payload: { takeId: string; shadowAttempt: number }) => Promise<unknown> }).run
beforeEach(() => {
  vi.resetAllMocks()
  mocks.findUnique.mockResolvedValue({ id: 'take', shadowAttempt: 2, deletedAt: null, proxyStatus: 'pending', mediaType: 'video/mp4', originalR2Key: 'raw.mp4', proxyR2Key: 'proxy.mp4', posterR2Key: null })
  mocks.updateMany.mockResolvedValue({ count: 1 })
})
it('does not encode an obsolete attempt', async () => {
  expect(await run({ takeId: 'take', shadowAttempt: 1 })).toMatchObject({ ok: false })
  expect(mocks.encode).not.toHaveBeenCalled()
})
it('does not encode when the pending take was deleted, retried, or claimed concurrently', async () => {
  mocks.updateMany.mockResolvedValueOnce({ count: 0 })
  expect(await run({ takeId: 'take', shadowAttempt: 2 })).toMatchObject({ ok: false, reason: 'not_pending' })
  expect(mocks.encode).not.toHaveBeenCalled()
})
it('stores the generated poster and filmstrip and publishes the completed take', async () => {
  mocks.encode.mockResolvedValue({ durationSeconds: 4, width: 1080, height: 1920, outputBytes: 1000, posterR2Key: 'proxy.jpg', filmstripR2Key: 'proxy.filmstrip.jpg' })
  expect(await run({ takeId: 'take', shadowAttempt: 2 })).toMatchObject({ ok: true })
  expect(mocks.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ shadowAttempt: 2, deletedAt: null }), data: expect.objectContaining({ proxyStatus: 'ready', posterR2Key: 'proxy.jpg', filmstripR2Key: 'proxy.filmstrip.jpg' }) }))
  expect(mocks.publish).toHaveBeenCalledTimes(2)
})
it('records an encoding failure for the current attempt and rethrows for Trigger', async () => {
  mocks.encode.mockRejectedValue(new Error('Decode failed'))
  await expect(run({ takeId: 'take', shadowAttempt: 2 })).rejects.toThrow('Decode failed')
  expect(mocks.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({ data: { proxyStatus: 'failed', encodeError: 'Decode failed' } }))
})
it('finishes the preview when the optional filmstrip could not be generated', async () => {
  mocks.encode.mockResolvedValue({ durationSeconds: 4, width: 1080, height: 1920, outputBytes: 1000, posterR2Key: null, filmstripR2Key: null })
  expect(await run({ takeId: 'take', shadowAttempt: 2 })).toMatchObject({ ok: true })
  expect(mocks.updateMany).toHaveBeenLastCalledWith(expect.objectContaining({
    data: expect.objectContaining({ proxyStatus: 'ready', filmstripR2Key: null }),
  }))
})
