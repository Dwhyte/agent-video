import { beforeEach, expect, it, vi } from 'vitest'
const database = vi.hoisted(() => ({ update: vi.fn(), findUniqueOrThrow: vi.fn() }))
vi.mock('../../lib/prisma', () => ({ prisma: { user: database } }))
vi.mock('../workspace/ensureUserWorkspace', () => ({ ensureUserWorkspace: vi.fn() }))
import { completeOnboardingName, completeOnboarding } from './onboardingService'
beforeEach(() => vi.clearAllMocks())
it('saves a trimmed chosen name without completing agent onboarding', async () => {
  database.update.mockResolvedValue({ id: 'one', name: 'Chosen' })
  await completeOnboardingName('one', '  Chosen  ')
  expect(database.update).toHaveBeenCalledWith({ where: { id: 'one' }, data: { name: 'Chosen' } })
})
it('rejects an empty name without writing it', async () => {
  await expect(completeOnboardingName('one', '   ')).rejects.toThrow('Name is required')
  expect(database.update).not.toHaveBeenCalled()
})
it('does not complete onboarding until a name has been chosen', async () => {
  database.findUniqueOrThrow.mockResolvedValue({ id: 'one', name: '' })
  await expect(completeOnboarding('one')).rejects.toThrow('Choose your name first')
  expect(database.update).not.toHaveBeenCalled()
})
it('marks completion independently from saving the profile name', async () => {
  database.findUniqueOrThrow.mockResolvedValue({ id: 'one', name: 'Chosen' })
  await completeOnboarding('one')
  expect(database.update).toHaveBeenCalledWith({ where: { id: 'one' }, data: { onboardingCompletedAt: expect.any(Date) } })
})
