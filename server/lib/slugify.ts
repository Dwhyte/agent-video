const SLUG_MAX_LENGTH = 80

export function slugifyTitle(input: string): string {
  const base = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)

  return base.length > 0 ? base : 'reel'
}

export function slugifySegment(input: string): string {
  return slugifyTitle(input)
}
