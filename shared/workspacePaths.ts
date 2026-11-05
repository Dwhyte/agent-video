export function workspaceHome(slug: string): string {
  return `/${slug}/home`
}

export function workspaceConnections(slug: string): string {
  return `/${slug}/connections`
}

export function workspaceSettings(slug: string): string {
  return `/${slug}/settings`
}

export function workspaceTake(slug: string, takeId: string): string {
  return `/${slug}/takes/${takeId}`
}

export function workspaceProject(slug: string, projectSlug: string): string {
  return `/${slug}/projects/${projectSlug}`
}

export function isWorkspaceSection(path: string, slug: string, section: 'home' | 'connections' | 'settings' | 'takes' | 'projects'): boolean {
  const base = `/${slug}/${section}`
  return path === base || path.startsWith(`${base}/`)
}
