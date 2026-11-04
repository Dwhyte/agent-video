import { finalizeAuthSession } from '~/features/auth/queries'
import { isAuthenticatedSession } from '~/lib/auth-session'
import { workspaceConnections, workspaceHome, workspaceSettings, workspaceTake } from '#shared/workspacePaths'

export default defineNuxtRouteMiddleware(async (to) => {
  if (import.meta.server) {
    return
  }

  const takeId = to.path.match(/^\/takes\/([^/]+)\/?$/)?.[1] ?? null
  const legacy = to.path === '/' || to.path === '/settings' || to.path === '/connections' || takeId !== null

  if (!legacy) {
    return
  }

  if (!(await isAuthenticatedSession())) {
    return
  }

  const user = await finalizeAuthSession()

  if (!user?.onboardingCompleted || !user.workspaceSlug) {
    return
  }

  if (to.path === '/') {
    return navigateTo(workspaceHome(user.workspaceSlug), { replace: true })
  }

  if (to.path === '/settings') {
    return navigateTo(workspaceSettings(user.workspaceSlug), { replace: true })
  }

  if (to.path === '/connections') {
    return navigateTo(workspaceConnections(user.workspaceSlug), { replace: true })
  }

  if (takeId) {
    return navigateTo(workspaceTake(user.workspaceSlug, takeId), { replace: true })
  }
})
