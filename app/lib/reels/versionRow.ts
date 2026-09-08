export type CompositionDocument = {
  tracks?: {
    picture?: Array<{ sourceClipId?: string | null }>
  }
}

export const VERSION_CARD_WIDTH = 152
export const VERSION_CARD_HEIGHT = Math.round((VERSION_CARD_WIDTH * 16) / 9)

export function pictureClipIds(
  composition: CompositionDocument | null | undefined,
): Set<string> {
  if (!composition?.tracks?.picture) {
    return new Set()
  }

  return new Set(
    composition.tracks.picture
      .map((item) => item.sourceClipId)
      .filter((id): id is string => Boolean(id)),
  )
}

export function clipIsInCut(
  clipId: string,
  composition: CompositionDocument | null | undefined,
): boolean {
  const ids = pictureClipIds(composition)

  if (ids.size === 0) {
    return true
  }

  return ids.has(clipId)
}

export function versionReceiptLabel(
  composition: CompositionDocument | null | undefined,
  totalClips: number,
  headline: string | null | undefined,
): string {
  const inCut = pictureClipIds(composition).size

  if (totalClips === 0) {
    return headline?.trim() || 'First pass ready.'
  }

  if (inCut >= totalClips) {
    if (headline?.trim()) {
      return headline.trim()
    }

    return 'First pass · everything usable, in order'
  }

  return `Kept ${inCut} of ${totalClips} clips`
}
