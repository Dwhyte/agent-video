import { expect, it } from 'vitest'
import { workspaceBase } from './workspaceSlug'

it('uses the first word of a name, lowercased, like the Laravel workspace slug', () => {
  expect(workspaceBase('Darren Uauiaq')).toBe('darren')
  expect(workspaceBase('  ')).toBe('workspace')
  expect(workspaceBase("O'Brien")).toBe('o-brien')
})
