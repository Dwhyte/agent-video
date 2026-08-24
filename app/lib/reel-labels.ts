import type { ReelSummary } from '~/types/reel'

export function reelTitle(reel: Pick<ReelSummary, 'id' | 'name'>): string {
  const trimmedName = reel.name?.trim()

  if (trimmedName) {
    return trimmedName
  }

  return `Reel ${reel.id.slice(0, 8)}`
}

export function reelRunLabel(reel: ReelSummary): string {
  if (reel.status === 'approved') {
    return 'Published'
  }

  if (reel.status === 'uploaded') {
    return 'Ready to run'
  }

  if (reel.status === 'processing') {
    return 'Running signature'
  }

  if (reel.status === 'uploading') {
    return 'Uploading…'
  }

  if (reel.status === 'failed') {
    return 'Run failed'
  }

  const version = reel.latestVersionNumber ?? 1

  return `Last run · v${version}`
}

export function reelAgentLabel(reel: ReelSummary): string {
  if (reel.status === 'uploading') {
    return 'Uploading footage…'
  }

  if (reel.status === 'uploaded') {
    return '—'
  }

  if (reel.status === 'processing') {
    return reel.agentHeadline ?? 'Running signature…'
  }

  if (reel.status === 'failed') {
    return 'Run failed.'
  }

  return '—'
}

export function reelListSubtitle(reel: ReelSummary): string {
  const headline = reel.agentHeadline?.trim()

  if (headline) {
    return headline
  }

  if (reel.status === 'processing') {
    return 'Running signature'
  }

  if (reel.status === 'uploading') {
    return 'Uploading footage'
  }

  if (reel.status === 'failed') {
    return 'Run failed'
  }

  if (reel.status === 'uploaded') {
    return reel.projectName ? `${reel.projectName} · Ready to run` : 'Ready to run'
  }

  return reel.projectName
}

export function reelIsActive(reel: ReelSummary): boolean {
  return reel.status === 'uploading' || reel.status === 'processing'
}

export function reelCanOpenEditor(reel: ReelSummary): boolean {
  return reel.status !== 'uploaded'
}

export function reelStatusColor(status: string): string {
  if (status === 'ready') {
    return 'success'
  }

  if (status === 'uploaded') {
    return 'info'
  }

  if (status === 'processing' || status === 'uploading') {
    return 'warning'
  }

  if (status === 'approved') {
    return 'primary'
  }

  if (status === 'failed') {
    return 'error'
  }

  return 'default'
}

export function formatReelModified(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

export function reelFilterHaystack(reel: ReelSummary): string {
  return [
    reelTitle(reel),
    reel.projectName,
    reelRunLabel(reel),
    reelAgentLabel(reel),
    reel.signatureLabel ?? '',
    reel.status,
  ]
    .join(' ')
    .toLowerCase()
}
