import {
  reelBucket,
  reelBucketLabel,
  reelBucketOrder,
  type ReelBucket,
} from '~/lib/reel-labels'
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

export function groupReelsByProject(reels: ReelSummary[]): ReelListGroup[] {
  const byProject = new Map<string, ReelSummary[]>()

  for (const reel of reels) {
    const key = reel.projectId
    const list = byProject.get(key) ?? []
    list.push(reel)
    byProject.set(key, list)
  }

  const groups: ReelListGroup[] = []

  for (const [projectId, projectReels] of byProject) {
    const sorted = sortByCreatedDesc(projectReels)
    const label = sorted[0]?.projectName ?? 'Project'

    groups.push({
      key: projectId,
      label: label.toUpperCase(),
      count: sorted.length,
      reels: sorted,
    })
  }

  return groups.sort((a, b) => {
    const aTime = new Date(a.reels[0]?.createdAt ?? 0).getTime()
    const bTime = new Date(b.reels[0]?.createdAt ?? 0).getTime()

    return bTime - aTime
  })
}

export function groupReelsByBucket(reels: ReelSummary[]): ReelListGroup[] {
  const byBucket = new Map<ReelBucket, ReelSummary[]>()

  for (const bucket of reelBucketOrder()) {
    byBucket.set(bucket, [])
  }

  for (const reel of reels) {
    const bucket = reelBucket(reel.status)
    byBucket.get(bucket)?.push(reel)
  }

  const groups: ReelListGroup[] = []

  for (const bucket of reelBucketOrder()) {
    const bucketReels = byBucket.get(bucket) ?? []

    if (bucketReels.length === 0) {
      continue
    }

    groups.push({
      key: bucket,
      label: reelBucketLabel(bucket).toUpperCase(),
      count: bucketReels.length,
      reels: sortByCreatedDesc(bucketReels),
    })
  }

  return groups
}

export function groupReelsForScope(
  reels: ReelSummary[],
  projectScopeId: string | null,
): ReelListGroup[] {
  if (projectScopeId === null) {
    return groupReelsByProject(reels)
  }

  return groupReelsByBucket(reels)
}
