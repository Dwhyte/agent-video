import { expect, it, vi } from 'vitest'
const upsert = vi.hoisted(() => vi.fn(async ({ create }: { create: { workspaceSlug?: string | null; name?: string } }) => ({
  ...create,
  workspaceSlug: create.workspaceSlug ?? null,
  name: create.name ?? '',
})))
const findFirst = vi.hoisted(() => vi.fn(async () => null))
vi.mock('../../lib/prisma', () => ({ prisma: { user: { upsert, findFirst, update: vi.fn() } } }))
import { ensureAppUserFromSupabaseUser } from './ensureAppUser'
it('uses Google metadata as an initial suggestion without overwriting a chosen name', async () => {
  await ensureAppUserFromSupabaseUser({ id: 'one', email: 'test@example.test', user_metadata: { full_name: 'Google Name' } } as never)
  const operation = upsert.mock.calls[0]![0]
  expect(operation.create.name).toBe('Google Name')
  expect(operation.create.workspaceSlug).toMatch(/^google-[a-z0-9]{6}$/)
  expect(operation.update).not.toHaveProperty('name')
  expect(operation.update).not.toHaveProperty('workspaceSlug')
})
it('does not invent an email-derived display name for magic-link accounts', async () => {
  upsert.mockClear()
  await ensureAppUserFromSupabaseUser({ id: 'one', email: 'private-email@example.test', user_metadata: {} } as never)
  const created = upsert.mock.calls[0]![0].create
  expect(created.name).toBe('')
  expect(created.workspaceSlug).toBeNull()
})
