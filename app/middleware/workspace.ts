import { fetchCurrentUser } from '~/features/auth/queries'
import { isAuthenticatedSession } from '~/lib/auth-session'

const WORKSPACE_PATTERN = /^[a-z0-9-]+$/

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) {
    return
  }

  if (!(await isAuthenticatedSession())) {
    return
  }

  const workspace = String(to.params.workspace ?? '')

  if (!WORKSPACE_PATTERN.test(workspace)) {
    throw createError({ statusCode: 404, statusMessage: 'Workspace not found' })
  }

  const user = await fetchCurrentUser()

  if (!user?.workspaceSlug || workspace !== user.workspaceSlug) {
    throw createError({ statusCode: 404, statusMessage: 'Workspace not found' })
  }
})
