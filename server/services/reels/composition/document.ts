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

  const normalizedTracks = {
    picture: tracks.picture ?? [],
    caption: tracks.caption ?? [],
    speech: tracks.speech ?? [],
    overlay: tracks.overlay ?? [],
    audio: tracks.audio ?? [],
  }

  for (const track of ['picture', 'caption', 'speech', 'overlay', 'audio'] as const) {
    if (!Array.isArray(normalizedTracks[track])) {
      throw new CompositionError(`Composition tracks.${track} must be an array.`)
    }
  }

  for (const [index, item] of normalizedTracks.picture.entries()) {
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

  const tracks = document.tracks
  const normalizedTracks = {
    picture: tracks.picture ?? [],
    caption: tracks.caption ?? [],
    speech: tracks.speech ?? [],
    overlay: tracks.overlay ?? [],
    audio: tracks.audio ?? [],
  }

  return {
    schema: 1,
    fps: document.fps ?? 30,
    size: {
      width: document.size?.width ?? 1080,
      height: document.size?.height ?? 1920,
    },
    tracks: {
      picture: [...normalizedTracks.picture],
      caption: [...normalizedTracks.caption],
      speech: [...normalizedTracks.speech],
      overlay: [...normalizedTracks.overlay],
      audio: [...normalizedTracks.audio],
    },
    captionStyle: document.captionStyle,
    locked: [...new Set(document.locked ?? [])],
    duration: durationFromPictureTrack(normalizedTracks.picture),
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
      inPoint: 0,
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
      speech: [],
      overlay: [],
      audio: [],
    },
    locked: [],
  })
}
