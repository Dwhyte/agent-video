import { isImageMedia } from './mediaKind'
import type { ReelSummary } from '~/types/reel'

export type ReelBucket =
  | 'working'
  | 'done'
  | 'published'
  | 'ready_to_run'
  | 'failed'

export type ReelActionVerb = 'Watch' | 'Open' | 'View' | 'Run' | null

const BUCKET_ORDER: ReelBucket[] = [
  'working',
  'done',
  'failed',
  'ready_to_run',
  'published',
]

export function reelBucket(status: string): ReelBucket {
  if (status === 'uploading' || status === 'processing') {
    return 'working'
  }

  if (status === 'ready') {
    return 'done'
  }

  if (status === 'approved') {
    return 'published'
  }

  if (status === 'uploaded') {
    return 'ready_to_run'
  }

  return 'failed'
}

export function reelBucketLabel(bucket: ReelBucket): string {
  switch (bucket) {
    case 'working':
      return 'Working'
    case 'done':
      return 'Done'
    case 'published':
      return 'Published'
    case 'ready_to_run':
      return 'Ready to run'
    case 'failed':
      return 'Failed'
  }
}

export function reelBucketOrder(): readonly ReelBucket[] {
  return BUCKET_ORDER
}

/** Map header status filter values to bucket checks. */
export function reelMatchesStatusFilter(
  reel: ReelSummary,
  statusFilter: string | null,
): boolean {
  if (statusFilter === null) {
    return true
  }

  if (statusFilter === 'working') {
    return reelBucket(reel.status) === 'working'
  }

  if (statusFilter === 'uploaded') {
    return reel.status === 'uploaded'
  }

  return reel.status === statusFilter
}

export function reelTitle(
  reel: Pick<ReelSummary, 'id' | 'name' | 'createdAt' | 'sourceBytesTotal'>,
): string {
  const trimmedName = reel.name?.trim()

  if (trimmedName) {
    return trimmedName
  }

  return 'Untitled reel'
}

/** Wrap-grid floor and scroll-rail tile width. Height follows 9:16. */
export const REEL_POSTER_CARD_MIN_WIDTH = 180

export type ReelPosterState = 'working' | 'ready' | 'raw' | 'live' | 'failed'

export function reelPosterState(status: string): ReelPosterState {
  if (status === 'uploading' || status === 'processing') {
    return 'working'
  }

  if (status === 'ready') {
    return 'ready'
  }

  if (status === 'approved') {
    return 'live'
  }

  if (status === 'uploaded') {
    return 'raw'
  }

  return 'failed'
}

export function reelPosterStateLabel(state: ReelPosterState): string {
  switch (state) {
    case 'working':
      return 'Cutting'
    case 'ready':
      return 'New cut'
    case 'raw':
      return 'Not cut'
    case 'live':
      return 'Posted'
    case 'failed':
      return 'Failed'
  }
}

export function reelPosterCaption(
  reel: Pick<ReelSummary, 'createdAt' | 'sourceCount'>,
): string {
  const count = reel.sourceCount ?? 0
  const shots = count === 1 ? '1 shot' : `${count} shots`

  return `${formatReelCardAge(reel.createdAt)} · ${shots}`
}

export function reelPosterAgentLine(reel: ReelSummary): string | null {
  const state = reelPosterState(reel.status)
  const headline = reel.agentHeadline?.trim()

  if (state === 'live') {
    return null
  }

  if (headline) {
    return headline
  }

  if (state === 'working') {
    return reel.status === 'uploading' ? 'Uploading' : 'Cutting…'
  }

  if (state === 'raw') {
    const count = reel.sourceCount ?? 0
    const clips = count === 1 ? '1 clip' : `${count} clips`

    return `${clips} in, nothing cut yet`
  }

  if (state === 'failed') {
    return 'Run failed'
  }

  return null
}

export function reelPosterVersion(reel: Pick<ReelSummary, 'latestVersionNumber'>): string | null {
  const version = reel.latestVersionNumber

  if (version === null || version === undefined) {
    return null
  }

  return `v${version}`
}

export function reelVersionTag(reel: ReelSummary): string | null {
  if (reelBucket(reel.status) === 'working') {
    return null
  }

  if (reel.status === 'uploaded') {
    return 'no run yet'
  }

  const version = reel.latestVersionNumber

  if (version === null) {
    return null
  }

  return `v${version}`
}

export function reelStateLine(reel: ReelSummary): string {
  const headline = reel.agentHeadline?.trim()

  if (reel.status === 'uploading') {
    return headline ? `Uploading · ${headline}` : 'Uploading'
  }

  if (reel.status === 'processing') {
    return headline
      ? `Running signature · ${headline}`
      : 'Running signature'
  }

  if (reel.status === 'ready') {
    const version = reel.latestVersionNumber

    if (version === null || version <= 1) {
      return 'Done · first cut'
    }

    return `Done · v${version}`
  }

  if (reel.status === 'approved') {
    return 'Published'
  }

  if (reel.status === 'uploaded') {
    return 'Ready to run'
  }

  return 'Run failed'
}

export function reelStateMeta(reel: ReelSummary): string {
  const count = reel.sourceCount ?? 0
  const sourceLabel =
    count === 1 ? '1 source' : `${count} sources`
  const clipLabel =
    count === 1 ? '1 clip' : `${count} clips`

  if (reel.status === 'uploading' || reel.status === 'processing') {
    return `${sourceLabel} in`
  }

  if (reel.status === 'uploaded') {
    return `${clipLabel} waiting, never run`
  }

  if (reel.status === 'failed') {
    const reason = reel.agentHeadline?.trim()

    return reason || 'Run failed'
  }

  if (reel.status === 'ready') {
    return reel.latestVersionNumber
      ? `v${reel.latestVersionNumber}`
      : 'first cut'
  }

  if (reel.status === 'approved') {
    const version = reel.latestVersionNumber

    return version ? `v${version}` : ''
  }

  return ''
}

export function reelActionVerb(reel: ReelSummary): ReelActionVerb {
  if (reel.status === 'uploading' || reel.status === 'processing') {
    return 'Watch'
  }

  if (reel.status === 'ready') {
    return 'Open'
  }

  if (reel.status === 'approved') {
    return 'View'
  }

  if (reel.status === 'uploaded') {
    return 'Run'
  }

  return null
}

/** Chip / poster label — bucket name for list, legacy compat for posters. */
export function reelRunLabel(reel: ReelSummary): string {
  return reelBucketLabel(reelBucket(reel.status))
}

export function reelIsActive(reel: ReelSummary): boolean {
  return reel.status === 'uploading' || reel.status === 'processing'
}

const RUN_PHASES = [
  'ingest',
  'resolve_signature',
  'generate_clips',
  'compose',
  'attach_version',
] as const

export type ReelRunProgress = {
  current: number
  total: number
}

export function reelRunProgress(reel: ReelSummary): ReelRunProgress | null {
  if (reel.status !== 'processing') {
    return null
  }

  const total = RUN_PHASES.length
  const phase = reel.runPhase

  if (!phase) {
    return { current: 1, total }
  }

  const index = RUN_PHASES.indexOf(phase as (typeof RUN_PHASES)[number])
  const current = index >= 0 ? index + 1 : 1

  return { current, total }
}

export function reelRunProgressWidth(reel: ReelSummary): string | null {
  const progress = reelRunProgress(reel)

  if (!progress) {
    return null
  }

  return `${(progress.current / progress.total) * 100}%`
}

export function reelCanOpenEditor(reel: ReelSummary): boolean {
  return reel.status !== 'uploaded'
}

/** Library cards use a still only — never the baked MP4. */
export function reelPosterSrc(
  reel: Pick<ReelSummary, 'status' | 'posterUrl' | 'mediaUrl' | 'mediaMimeType'>,
  localUrl?: string | null,
): string | null {
  if (reel.posterUrl) {
    return reel.posterUrl
  }

  if (localUrl && isImageMedia(null, localUrl)) {
    return localUrl
  }

  if (reel.status === 'uploading') {
    return null
  }

  if (isImageMedia(reel.mediaMimeType, reel.mediaUrl)) {
    return reel.mediaUrl
  }

  return null
}

export function reelStatusColor(status: string): string {
  const bucket = reelBucket(status)

  if (bucket === 'done') {
    return 'primary'
  }

  if (bucket === 'ready_to_run') {
    return 'info'
  }

  if (bucket === 'working') {
    return 'warning'
  }

  if (bucket === 'published') {
    return 'default'
  }

  if (bucket === 'failed') {
    return 'error'
  }

  return 'default'
}

export function formatReelRelativeTime(value: string): string {
  const then = new Date(value).getTime()
  const now = Date.now()
  const diffMs = now - then

  if (diffMs < 60_000) {
    return 'now'
  }

  const minutes = Math.floor(diffMs / 60_000)

  if (minutes < 60) {
    return `${minutes}m`
  }

  const hours = Math.floor(minutes / 60)

  if (hours < 24) {
    return `${hours}h`
  }

  const days = Math.floor(hours / 24)

  if (days === 1) {
    return 'Yesterday'
  }

  if (days < 7) {
    return `${days}d`
  }

  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })
}

export function formatReelCardAge(value: string): string {
  const then = new Date(value).getTime()
  const now = Date.now()
  const diffMs = now - then

  if (diffMs < 60_000) {
    return 'now'
  }

  const minutes = Math.floor(diffMs / 60_000)

  if (minutes < 60) {
    return `${minutes}m`
  }

  const hours = Math.floor(minutes / 60)

  if (hours < 24) {
    return `${hours}h`
  }

  const days = Math.floor(hours / 24)

  if (days < 7) {
    return `${days}d`
  }

  const weeks = Math.floor(days / 7)

  if (weeks < 8) {
    return `${weeks}w`
  }

  return new Date(value).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
  })
}

export function reelFilterHaystack(reel: ReelSummary): string {
  return [
    reelTitle(reel),
    ...(reel.tags ?? []),
    reelStateLine(reel),
    reelStateMeta(reel),
    reelBucketLabel(reelBucket(reel.status)),
    reel.status,
  ]
    .join(' ')
    .toLowerCase()
}

export function reelMatchesTagFilter(
  reel: ReelSummary,
  tag: string | null,
): boolean {
  if (tag === null) {
    return true
  }

  return (reel.tags ?? []).includes(tag)
}

export type ReelSortField = 'updatedAt' | 'createdAt' | 'size'

export type ReelSortDirection = 'asc' | 'desc'

export function compareReelsForSort(
  left: ReelSummary,
  right: ReelSummary,
  field: ReelSortField,
  direction: ReelSortDirection,
): number {
  let delta = 0

  if (field === 'size') {
    delta = (left.sourceBytesTotal ?? 0) - (right.sourceBytesTotal ?? 0)
  } else if (field === 'createdAt') {
    delta =
      new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime()
  } else {
    delta =
      new Date(left.updatedAt).getTime() - new Date(right.updatedAt).getTime()
  }

  if (delta === 0) {
    delta = left.id.localeCompare(right.id)
  }

  return direction === 'asc' ? delta : -delta
}
