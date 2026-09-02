const overlappingPageTransition = { name: 'page' }

export function normalizeAppPath(path: string): string {
  return path.replace(/\/+$/, '') || '/'
}

/** Match the PHP app: Library swaps instantly so reel appear is the motion. */
export function isInstantTransitionPath(path: string): boolean {
  const current = normalizeAppPath(path)

  return current === '/' || current.startsWith('/reels/')
}

export function resolvePageTransition(
  toPath: string,
  fromPath: string,
  useNativeViewTransitions: boolean,
): { name: string } | false {
  if (
    useNativeViewTransitions
    || isInstantTransitionPath(toPath)
    || isInstantTransitionPath(fromPath)
  ) {
    return false
  }

  return overlappingPageTransition
}
