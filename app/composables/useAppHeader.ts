import type { RouteMeta } from 'vue-router'
import type { AppHeaderLayout, AppHeaderMode } from '~/types/app-shell'

function pathDepthFor(path: string): number {
  return path.split('/').filter(Boolean).length
}

function normalizedPath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

export function resolveAppHeaderMode(
  path: string,
  meta: RouteMeta = {},
): AppHeaderMode {
  if (meta.appHeaderMode) {
    return meta.appHeaderMode
  }

  if (meta.hideAppHeaderTitle === true) {
    return 'hub'
  }

  if (normalizedPath(path) === '/') {
    return 'stack'
  }

  return 'bar'
}

export function resolveAppHeaderLayout(
  path: string,
  meta: RouteMeta = {},
): AppHeaderLayout {
  if (meta.appHeaderLayout) {
    return meta.appHeaderLayout
  }

  if (normalizedPath(path) === '/' || resolveAppHeaderMode(path, meta) === 'hub') {
    return 'title'
  }

  return 'breadcrumbs'
}

export function showBackFromRoute(path: string, meta: RouteMeta = {}): boolean {
  if (meta.appHeaderBackButton === false) {
    return false
  }

  if (meta.appHeaderBackButton === true) {
    return true
  }

  if (normalizedPath(path) === '/') {
    return false
  }

  const mode = resolveAppHeaderMode(path, meta)

  if (mode === 'hub') {
    return false
  }

  if (mode === 'stack') {
    return true
  }

  return mode === 'bar'
}

export function showBarTitleFromRoute(path: string, meta: RouteMeta = {}): boolean {
  if (meta.appHeaderShowTitle === false) {
    return false
  }

  if (meta.appHeaderShowTitle === true) {
    return true
  }

  if (meta.hideAppHeaderTitle === true) {
    return false
  }

  return resolveAppHeaderMode(path, meta) !== 'hub'
}

export function headerBackToForPath(
  path: string,
  meta: RouteMeta = {},
): string | null {
  if (meta.appHeaderBackTo) {
    return meta.appHeaderBackTo
  }

  const normalized = normalizedPath(path)

  if (normalized.startsWith('/reels/') && pathDepthFor(normalized) === 2) {
    return '/'
  }

  if (path.startsWith('/settings/') && path !== '/settings/profile') {
    return '/settings/profile'
  }

  return null
}
