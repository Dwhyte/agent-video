import { normalize, resolve } from './document'
import type {
  CompositionDocument,
  RemotionInputProps,
  SourceClipForHydration,
} from './types'

type ResolveReadUrl = (storageKey: string) => Promise<string>

export async function hydrateRemotionProps(
  composition: CompositionDocument | null | undefined,
  sourceClips: SourceClipForHydration[],
  resolveReadUrl: ResolveReadUrl,
  fallbackVideoUrl?: string | null,
): Promise<RemotionInputProps | null> {
  const document = resolve(composition)

  if (!document) {
    return null
  }

  const clipUrls = new Map<string, string>()

  await Promise.all(
    sourceClips.map(async (clip) => {
      clipUrls.set(clip.id, await resolveReadUrl(clip.storageKey))
    }),
  )

  const firstClip = sourceClips[0]
  const fallbackSrc = firstClip
    ? await resolveReadUrl(firstClip.storageKey)
    : (fallbackVideoUrl ?? null)

  const picture = document.tracks.picture.map((item) => {
    const sourceClipId = item.sourceClipId ?? item.id

    return {
      ...item,
      sourceClipId,
      src: clipUrls.get(sourceClipId) ?? null,
    }
  })

  return {
    ...document,
    tracks: {
      ...document.tracks,
      picture,
    },
    fallbackSrc,
  }
}

export function hydrateRemotionPropsSync(
  composition: CompositionDocument,
  clipUrlById: Map<string, string>,
  fallbackSrc: string | null = null,
): RemotionInputProps {
  const document = normalize(composition)

  const picture = document.tracks.picture.map((item) => {
    const sourceClipId = item.sourceClipId ?? item.id

    return {
      ...item,
      sourceClipId,
      src: clipUrlById.get(sourceClipId) ?? null,
    }
  })

  return {
    ...document,
    tracks: {
      ...document.tracks,
      picture,
    },
    fallbackSrc,
  }
}
