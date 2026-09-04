const overlappingPageTransition = { name: 'page' }

const PUBLIC_CHROME_LAYOUTS = new Set(['auth', 'onboarding'])
const APP_CHROME_LAYOUTS = new Set(['app', 'editor'])

export type PageTransitionRoute = {
  path: string
  meta?: { layout?: unknown }
}

export function normalizeAppPath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

export function isPublicChromePath(path: string): boolean {
  const current = normalizeAppPath(path)

  return current === '/login' || current.startsWith('/onboarding')
}

export function isPublicChromeRoute(route: PageTransitionRoute): boolean {
  const layout = route.meta?.layout

  if (typeof layout === 'string' && APP_CHROME_LAYOUTS.has(layout)) {
    return false
  }

  if (typeof layout === 'string' && PUBLIC_CHROME_LAYOUTS.has(layout)) {
    return true
  }

  return isPublicChromePath(route.path)
}

/** App-shell routes swap instantly so drawer/header rail changes do not fade. */
export function isInstantTransitionPath(path: string): boolean {
  return !isPublicChromePath(path)
}

export function resolvePageTransition(
  to: PageTransitionRoute,
  from: PageTransitionRoute,
): { name: string } | false {
  if (isPublicChromeRoute(to) || isPublicChromeRoute(from)) {
    return overlappingPageTransition
  }

  return false
}
