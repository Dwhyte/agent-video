import { prisma } from '../../lib/prisma'
import { startFirstPass } from '../reels/reelService'

export async function runHouseCut(userId: string, reelId: string) {
  return startFirstPass(userId, reelId)
}

export async function loadReelFootageSummary(reelId: string): Promise<{
  clipCount: number
  totalSeconds: number
  name: string
}> {
  const reel = await prisma.reel.findUnique({
    where: { id: reelId },
    select: {
      name: true,
      sourceClips: {
        select: { durationSeconds: true },
      },
    },
  })

  if (!reel) {
    return { clipCount: 0, totalSeconds: 0, name: 'Untitled reel' }
  }

  const clipCount = reel.sourceClips.length
  const totalSeconds = reel.sourceClips.reduce(
    (sum, clip) => sum + (clip.durationSeconds ?? 0),
    0,
  )

  return {
    clipCount,
    totalSeconds: Math.round(totalSeconds * 10) / 10,
    name: reel.name?.trim() || 'Untitled reel',
  }
}

function formatDuration(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = Math.round(totalSeconds % 60)

  if (minutes === 0) {
    return `${seconds}s`
  }

  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

export function buildReelIntroMessage(input: {
  name: string
  clipCount: number
  totalSeconds: number
}): string {
  const durationLabel =
    input.totalSeconds > 0 ? formatDuration(input.totalSeconds) : 'your clips'
  const clipLabel =
    input.clipCount === 1 ? '1 clip' : `${input.clipCount} clips`

  return [
    `${clipLabel} — ${durationLabel} of footage in **${input.name}**.`,
    '',
    'I can cut to your house style, add captions, trim takes, or just talk through what you want.',
    '',
    'Try **Add a caption** to see an edit land on the canvas live.',
  ].join('\n')
}
