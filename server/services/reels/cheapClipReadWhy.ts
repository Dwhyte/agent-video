import type { LegacyReel as Reel, SourceClip } from '@prisma/client'

import { clipDisplayName } from './clipDisplayName'

const DEFAULT_TARGET_SECONDS = 30

function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const minutes = Math.floor(total / 60)
  const remainder = total % 60

  return `${minutes}:${String(remainder).padStart(2, '0')}`
}

export async function cheapClipReadWhy(input: {
  clip: SourceClip
  reel: Reel
  failed?: boolean
  silent?: boolean
}): Promise<string> {
  void input.reel

  if (input.failed) {
    return 'Could not read this one.'
  }

  if (input.silent) {
    return 'No words in this one — it is a look.'
  }

  const duration = input.clip.durationSeconds

  if (duration !== null && duration > DEFAULT_TARGET_SECONDS) {
    return `Runs long at ${formatDuration(duration)}`
  }

  return `${clipDisplayName(input.clip.originalFilename)} — read`
}
