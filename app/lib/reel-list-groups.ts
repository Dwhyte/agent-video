import type { ReelSummary } from '~/types/reel'

export type ReelListGroup = {
  key: string
  label: string
  count: number
  reels: ReelSummary[]
}

function sortByCreatedDesc(reels: ReelSummary[]): ReelSummary[] {
  return [...reels].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )
}

export function groupReelsFlat(reels: ReelSummary[]): ReelListGroup[] {
  const sorted = sortByCreatedDesc(reels)

  if (sorted.length === 0) {
    return []
  }

  return [
    {
      key: 'all',
      label: 'REELS',
      count: sorted.length,
      reels: sorted,
    },
  ]
}

export function groupReelsForScope(reels: ReelSummary[]): ReelListGroup[] {
  return groupReelsFlat(reels)
}
