export function workspaceHome(slug: string): string {
  return `/${slug}/home`
}

export function workspaceSettings(slug: string): string {
  return `/${slug}/settings`
}

export function workspaceSettingsTab(slug: string, tab: 'account' | 'connections'): string {
  return `${workspaceSettings(slug)}?tab=${tab}`
}

export function workspaceConnections(slug: string): string {
  return workspaceSettingsTab(slug, 'connections')
}

export function workspaceTake(slug: string, takeId: string): string {
  return `/${slug}/takes/${takeId}`
}

export function workspaceProject(slug: string, projectId: string): string {
  return `/${slug}/projects/${projectId}`
}

export function workspaceProjectReview(slug: string, projectId: string): string {
  return `/${slug}/review/${projectId}`
}

export function isWorkspaceSection(path: string, slug: string, section: 'home' | 'connections' | 'settings' | 'takes' | 'projects'): boolean {
  const base = `/${slug}/${section}`
  return path === base || path.startsWith(`${base}/`)
}
