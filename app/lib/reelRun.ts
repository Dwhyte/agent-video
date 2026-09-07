export type ReelRunSnapshot = {
  kind?: string | null
  status?: string | null
  headline?: string | null
} | null

export function isTranscribeRun(run: ReelRunSnapshot): boolean {
  if (!run) {
    return false
  }

  if (run.kind === 'revision') {
    const headline = run.headline?.trim() ?? ''

    return headline.startsWith('Transcribing')
  }

  return false
}

export function isTranscribeRunActive(run: ReelRunSnapshot): boolean {
  if (!isTranscribeRun(run)) {
    return false
  }

  return run?.status === 'queued' || run?.status === 'running'
}
