import type {
  CompositionDocument,
  SourceClipForComposition,
} from './types'

export class CompositionError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'CompositionError'
  }
}

export function durationFromPictureTrack(
  pictureTrack: Array<{ length: number }>,
): number {
  const total = pictureTrack.reduce(
    (sum, item) => sum + (item.length ?? 0),
    0,
  )

  return Math.max(6.0, Math.round(total * 100) / 100)
}

export function validate(document: unknown): asserts document is CompositionDocument {
  if (
    typeof document !== 'object'
    || document === null
    || !('schema' in document)
    || (document as CompositionDocument).schema !== 1
  ) {
    throw new CompositionError('Composition schema must be 1.')
  }

  const tracks = (document as CompositionDocument).tracks

  if (!tracks || typeof tracks !== 'object') {
    throw new CompositionError('Composition tracks must be an object.')
  }

  for (const track of ['picture', 'caption', 'overlay', 'audio'] as const) {
    if (!Array.isArray(tracks[track])) {
      throw new CompositionError(`Composition tracks.${track} must be an array.`)
    }
  }

  for (const [index, item] of tracks.picture.entries()) {
    if (
      typeof item !== 'object'
      || item === null
      || !('id' in item)
      || !('length' in item)
    ) {
      throw new CompositionError(`Picture item at index ${index} is invalid.`)
    }
  }
}

export function normalize(document: CompositionDocument): CompositionDocument {
  validate(document)

  return {
    schema: 1,
    fps: document.fps ?? 30,
    size: {
      width: document.size?.width ?? 1080,
      height: document.size?.height ?? 1920,
    },
    tracks: {
      picture: [...(document.tracks.picture ?? [])],
      caption: [...(document.tracks.caption ?? [])],
      overlay: [...(document.tracks.overlay ?? [])],
      audio: [...(document.tracks.audio ?? [])],
    },
    locked: [...new Set(document.locked ?? [])],
    duration: durationFromPictureTrack(document.tracks.picture ?? []),
  }
}

export function resolve(
  document: CompositionDocument | null | undefined,
): CompositionDocument | null {
  if (document === null || document === undefined) {
    return null
  }

  return normalize(document)
}

export function compositionFromSourceClips(
  sourceClips: SourceClipForComposition[],
): CompositionDocument {
  const clips = [...sourceClips].sort(
    (clipA, clipB) => clipA.sort - clipB.sort,
  )

  const picture = clips.map((clip) => {
    let length = clip.durationSeconds

    if (length === null || length < 1.6) {
      length = 3.0
    }

    return {
      id: clip.id,
      sourceClipId: clip.id,
      length: Math.round(length * 100) / 100,
    }
  })

  return normalize({
    schema: 1,
    fps: 30,
    size: { width: 1080, height: 1920 },
    duration: 0,
    tracks: {
      picture,
      caption: [],
      overlay: [],
      audio: [],
    },
    locked: [],
  })
}
