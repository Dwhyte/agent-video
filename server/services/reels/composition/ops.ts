import { normalize, CompositionError } from './document'
import type {
  CompositionDocument,
  CompositionExecuteOp,
  CompositionPatch,
  PictureItem,
  SpeechItem,
} from './types'

const ALLOWED_PATCH_PREFIXES = [
  '/tracks/caption/',
  '/tracks/caption',
  '/tracks/speech/',
  '/tracks/speech',
  '/tracks/overlay',
  '/tracks/audio/',
  '/captionStyle',
  '/locked',
]

function isAllowedPatchPath(path: string): boolean {
  return ALLOWED_PATCH_PREFIXES.some(
    (prefix) => path === prefix || path.startsWith(prefix),
  )
}

function replaceAtPath(
  document: CompositionDocument,
  path: string,
  value: unknown,
): void {
  if (path === '/locked') {
    if (!Array.isArray(value)) {
      throw new CompositionError('Locked must be an array.')
    }

    document.locked = [...value]

    return
  }

  if (path === '/captionStyle') {
    if (!value || typeof value !== 'object') {
      throw new CompositionError('Caption style must be an object.')
    }

    document.captionStyle = value as CompositionDocument['captionStyle']

    return
  }

  const match = /^\/tracks\/(caption|speech|overlay|audio)\/(\d+)\/(.+)$/.exec(path)

  if (!match) {
    throw new CompositionError(`Invalid patch path: ${path}`)
  }

  const track = match[1] as 'caption' | 'speech' | 'overlay' | 'audio'
  const index = Number.parseInt(match[2]!, 10)
  const field = match[3]!

  const item = document.tracks[track][index]

  if (!item || typeof item !== 'object') {
    throw new CompositionError(`Track item not found for path: ${path}`)
  }

  ;(item as Record<string, unknown>)[field] = value
}

export function applyPatches(
  composition: CompositionDocument,
  patches: CompositionPatch[],
): CompositionDocument {
  const document = normalize(composition)

  for (const patch of patches) {
    const operation = patch.op
    const path = patch.path

    if (!isAllowedPatchPath(path)) {
      throw new CompositionError(`Patch path not allowed: ${path}`)
    }

    if (operation === 'replace') {
      replaceAtPath(document, path, patch.value)
    } else if (operation === 'add' && path === '/locked') {
      const lockedPath = String(patch.value ?? '')

      if (lockedPath !== '' && !document.locked.includes(lockedPath)) {
        document.locked.push(lockedPath)
      }
    } else if (operation === 'add' && path === '/tracks/overlay') {
      if (!patch.value || typeof patch.value !== 'object') {
        throw new CompositionError('Overlay add requires an item value.')
      }

      document.tracks.overlay.push(patch.value as CompositionDocument['tracks']['overlay'][number])
    } else if (operation === 'add' && path === '/tracks/caption') {
      if (!patch.value || typeof patch.value !== 'object') {
        throw new CompositionError('Caption add requires an item value.')
      }

      document.tracks.caption.push(patch.value as CompositionDocument['tracks']['caption'][number])
    } else if (operation === 'add' && path === '/tracks/speech') {
      if (!patch.value || typeof patch.value !== 'object') {
        throw new CompositionError('Speech add requires an item value.')
      }

      document.tracks.speech.push(patch.value as CompositionDocument['tracks']['speech'][number])
    } else if (operation === 'remove') {
      const overlayMatch = /^\/tracks\/overlay\/(\d+)$/.exec(path)
      const captionMatch = /^\/tracks\/caption\/(\d+)$/.exec(path)
      const speechMatch = /^\/tracks\/speech\/(\d+)$/.exec(path)

      if (overlayMatch) {
        const index = Number.parseInt(overlayMatch[1]!, 10)

        if (!document.tracks.overlay[index]) {
          throw new CompositionError(`Track item not found for path: ${path}`)
        }

        document.tracks.overlay.splice(index, 1)
      } else if (captionMatch) {
        const index = Number.parseInt(captionMatch[1]!, 10)

        if (!document.tracks.caption[index]) {
          throw new CompositionError(`Track item not found for path: ${path}`)
        }

        document.tracks.caption.splice(index, 1)
      } else if (speechMatch) {
        const index = Number.parseInt(speechMatch[1]!, 10)

        if (!document.tracks.speech[index]) {
          throw new CompositionError(`Track item not found for path: ${path}`)
        }

        document.tracks.speech.splice(index, 1)
      } else {
        throw new CompositionError(`Unsupported patch operation: ${operation}`)
      }
    } else {
      throw new CompositionError(`Unsupported patch operation: ${operation}`)
    }
  }

  return normalize(document)
}

function reorderPicture(picture: PictureItem[], order: string[]): PictureItem[] {
  const byId = new Map(picture.map((item) => [item.id, item]))
  const reordered: PictureItem[] = []

  for (const id of order) {
    const item = byId.get(id)

    if (!item) {
      throw new CompositionError(`Unknown picture id: ${id}`)
    }

    reordered.push(item)
    byId.delete(id)
  }

  return [...reordered, ...byId.values()]
}

function trimPicture(
  picture: PictureItem[],
  id: string,
  length: number,
): PictureItem[] {
  if (length < 1.6) {
    throw new CompositionError('Picture length must be at least 1.6 seconds.')
  }

  return picture.map((item) =>
    item.id === id ? { ...item, length: Math.round(length * 100) / 100 } : item,
  )
}

function removePicture(picture: PictureItem[], id: string): PictureItem[] {
  const filtered = picture.filter((item) => item.id !== id)

  if (filtered.length === 0) {
    throw new CompositionError('Cannot remove the last picture item.')
  }

  return filtered
}

function retimePicture(
  picture: PictureItem[],
  id: string,
  playbackRate: number,
  length: number,
): PictureItem[] {
  if (length < 1.6) {
    throw new CompositionError('Picture length must be at least 1.6 seconds.')
  }

  if (playbackRate <= 0) {
    throw new CompositionError('Playback rate must be greater than zero.')
  }

  return picture.map((item) =>
    item.id === id
      ? {
          ...item,
          playbackRate: Math.round(playbackRate * 100) / 100,
          length: Math.round(length * 100) / 100,
        }
      : item,
  )
}

function transitionPicture(
  picture: PictureItem[],
  id: string,
  transition: 'cut' | 'fade' | 'slide',
): PictureItem[] {
  if (!['cut', 'fade', 'slide'].includes(transition)) {
    throw new CompositionError(`Unknown transition: ${transition}`)
  }

  return picture.map((item) =>
    item.id === id ? { ...item, transition } : item,
  )
}

function setWindowPicture(
  picture: PictureItem[],
  id: string,
  inPoint: number,
  length: number,
): PictureItem[] {
  if (length < 1.6) {
    throw new CompositionError('Picture length must be at least 1.6 seconds.')
  }

  if (inPoint < 0) {
    throw new CompositionError('In point must be zero or greater.')
  }

  return picture.map((item) =>
    item.id === id
      ? {
          ...item,
          inPoint: Math.round(inPoint * 100) / 100,
          length: Math.round(length * 100) / 100,
        }
      : item,
  )
}

function patchSpeech(
  speech: SpeechItem[],
  id: string,
  included: boolean,
): SpeechItem[] {
  return speech.map((item) =>
    item.id === id ? { ...item, included } : item,
  )
}

export function execute(
  composition: CompositionDocument,
  ops: CompositionExecuteOp[],
): CompositionDocument {
  const document = normalize(composition)
  let picture = document.tracks.picture
  let speech = document.tracks.speech

  for (const operation of ops) {
    if (operation.op === 'reorder') {
      picture = reorderPicture(picture, operation.order)
    } else if (operation.op === 'trim') {
      picture = trimPicture(picture, operation.id, operation.length)
    } else if (operation.op === 'remove') {
      picture = removePicture(picture, operation.id)
    } else if (operation.op === 'retime') {
      picture = retimePicture(
        picture,
        operation.id,
        operation.playbackRate,
        operation.length,
      )
    } else if (operation.op === 'transition') {
      picture = transitionPicture(picture, operation.id, operation.transition)
    } else if (operation.op === 'setWindow') {
      picture = setWindowPicture(
        picture,
        operation.id,
        operation.inPoint,
        operation.length,
      )
    } else if (operation.op === 'excludeSpeech') {
      speech = patchSpeech(speech, operation.id, false)
    } else if (operation.op === 'restoreSpeech') {
      speech = patchSpeech(speech, operation.id, true)
    } else {
      throw new CompositionError('Unsupported execute operation.')
    }
  }

  document.tracks.picture = picture
  document.tracks.speech = speech

  return normalize(document)
}
