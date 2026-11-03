import { prisma } from '../../lib/prisma'
import { startFirstPass } from '../reels/reelService'

export const LAUNCH_SIGNATURE_BOOK_NAME = 'Bold gold'
export const LAUNCH_MAX_LENGTH_LABEL = '0:30'

export const REEL_UNDERSTAND_INTRO_TEXT = [
  'I will read your words, find where you said the same line twice, and pick a take for each. Once you approve the words, I will cut the video to match. Your headings and captions come out in Bold gold.',
  'Say the word and I will start.',
].join('\n\n')

export type ReelBriefingPart = {
  type: 'briefing'
  clips: number
  signatureBook: string
  maxLength: string
}

export async function runHouseCut(userId: string, reelId: string) {
  return startFirstPass(userId, reelId)
}

export async function loadReelFootageSummary(reelId: string): Promise<{
  clipCount: number
  totalSeconds: number
  name: string
}> {
  const reel = await prisma.legacyReel.findUnique({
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

export function buildReelIntroMessage(): string {
  return REEL_UNDERSTAND_INTRO_TEXT
}

export function buildReelIntroParts(input: {
  clipCount: number
}): ReelBriefingPart[] {
  return [
    {
      type: 'briefing',
      clips: input.clipCount,
      signatureBook: LAUNCH_SIGNATURE_BOOK_NAME,
      maxLength: LAUNCH_MAX_LENGTH_LABEL,
    },
  ]
}
