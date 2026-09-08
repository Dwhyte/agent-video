import type { SourceClipIngestState } from '~/types/reel'

export function clipDisplayName(filename: string): string {
  const basename = filename.includes('/')
    ? filename.split('/').pop() ?? filename
    : filename
  const extension = basename.split('.').pop()?.toLowerCase() ?? ''

  if (!extension || basename === extension) {
    return basename
  }

  return basename.slice(0, -(extension.length + 1))
}

export function formatClipDuration(seconds: number | null): string | null {
  if (seconds === null || !Number.isFinite(seconds) || seconds <= 0) {
    return null
  }

  const total = Math.round(seconds)
  const minutes = Math.floor(total / 60)
  const remainder = total % 60

  return `${minutes}:${String(remainder).padStart(2, '0')}`
}

export function ingestCountLabel(readCount: number, totalCount: number): string {
  if (totalCount === 0) {
    return ''
  }

  if (readCount >= totalCount) {
    return `All ${totalCount} read`
  }

  return `Read ${readCount} of ${totalCount}`
}

export function isPendingIngestState(state: SourceClipIngestState): boolean {
  return (
    state === 'queued'
    || state === 'uploading'
    || state === 'stored'
    || state === 'reading'
  )
}

export function isReadIngestState(state: SourceClipIngestState): boolean {
  return state === 'read'
}

const DECIDING_PHASES = new Set([
  'resolve_signature',
  'generate_clips',
  'compose',
  'attach_version',
])

export function stageFromRunPhase(
  phase: string | null | undefined,
): 'deciding' | null {
  if (phase === null || phase === undefined) {
    return null
  }

  return DECIDING_PHASES.has(phase) ? 'deciding' : null
}
