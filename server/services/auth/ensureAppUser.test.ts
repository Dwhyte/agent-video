import { expect, it, vi } from 'vitest'
const upsert = vi.hoisted(() => vi.fn())
vi.mock('../../lib/prisma', () => ({ prisma: { user: { upsert } } }))
import { ensureAppUserFromSupabaseUser } from './ensureAppUser'
it('uses Google metadata as an initial suggestion without overwriting a chosen name', async () => {
  await ensureAppUserFromSupabaseUser({ id: 'one', email: 'test@example.test', user_metadata: { full_name: 'Google Name' } } as never)
  const operation = upsert.mock.calls[0]![0]
  expect(operation.create.name).toBe('Google Name')
  expect(operation.update).not.toHaveProperty('name')
})
it('does not invent an email-derived display name for magic-link accounts', async () => {
  upsert.mockClear()
  await ensureAppUserFromSupabaseUser({ id: 'one', email: 'private-email@example.test', user_metadata: {} } as never)
  expect(upsert.mock.calls[0]![0].create.name).toBe('')
})
