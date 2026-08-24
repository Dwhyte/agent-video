import type { RouteMeta } from 'vue-router'
import type { AppHeaderMode } from '~/types/app-shell'

export function resolveAppHeaderMode(meta: {
  appHeaderMode?: AppHeaderMode
  hideAppHeaderTitle?: boolean
}): AppHeaderMode {
  if (meta.appHeaderMode) {
    return meta.appHeaderMode
  }

  return meta.hideAppHeaderTitle === true ? 'hub' : 'bar'
}

function pathDepthFor(path: string): number {
  return path.split('/').filter(Boolean).length
}

export function showBackFromRoute(path: string, meta: RouteMeta): boolean {
  if (meta.appHeaderBackButton === false) {
    return false
  }

  if (meta.appHeaderBackButton === true) {
    return true
  }

  const mode = resolveAppHeaderMode(meta)

  if (mode === 'stack') {
    return true
  }

  return mode === 'bar' && pathDepthFor(path) > 1
}

export function showBarTitleFromRoute(meta: RouteMeta): boolean {
  if (meta.appHeaderShowTitle === false) {
    return false
  }

  if (meta.appHeaderShowTitle === true) {
    return true
  }

  if (meta.hideAppHeaderTitle === true) {
    return false
  }

  return resolveAppHeaderMode(meta) !== 'hub'
}
