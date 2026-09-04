import { randomBytes } from 'node:crypto'

import type { GroqWhisperSegment } from '../ai/groqWhisper'
import type { SpeechItem } from './composition/types'

function roundSeconds(value: number): number {
  return Math.round(value * 100) / 100
}

export function speechItemsFromGroqSegments(
  segments: GroqWhisperSegment[],
  sourceClipId: string,
): SpeechItem[] {
  const items: SpeechItem[] = []

  for (const segment of segments) {
    const text = segment.text.trim()

    if (text === '') {
      continue
    }

    items.push({
      id: `speech-${sourceClipId}-${randomBytes(3).toString('hex')}`,
      sourceClipId,
      start: roundSeconds(segment.start),
      end: roundSeconds(segment.end),
      text,
      included: true,
    })
  }

  return items
}
