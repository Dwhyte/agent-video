import { randomBytes } from 'node:crypto'

import type { PinActionTag } from '@prisma/client'

import { normalize } from './document'
import type {
  CompositionDocument,
  OverlayItem,
  PinMapResult,
  PictureItem,
} from './types'

type PictureHit = {
  item: PictureItem
  start: number
  index: number
}

function pictureAt(
  document: CompositionDocument,
  timestamp: number,
): PictureHit | null {
  let cursor = 0

  for (const [index, item] of document.tracks.picture.entries()) {
    const length = item.length
    const end = cursor + length
    const isLast = index === document.tracks.picture.length - 1

    if (
      timestamp >= cursor
      && (timestamp < end || (timestamp === end && isLast))
    ) {
      return { item, start: cursor, index }
    }

    cursor = end
  }

  return null
}

function indexCovering(
  items: Array<{ start?: number; duration?: number }>,
  timestamp: number,
): number | null {
  for (const [index, item] of items.entries()) {
    const start = item.start ?? 0
    const end = start + (item.duration ?? 0)

    if (timestamp >= start && timestamp < end) {
      return index
    }
  }

  return null
}

function mapped(
  patches: PinMapResult['patches'] = [],
  ops: PinMapResult['ops'] = [],
  resulting: Record<string, unknown> = {},
): PinMapResult {
  return {
    status: 'mapped',
    reason: null,
    patches,
    ops,
    resultingCompositionPatch: resulting,
  }
}

function unmappable(reason: string): PinMapResult {
  return {
    status: 'unmappable',
    reason,
    patches: [],
    ops: [],
    resultingCompositionPatch: null,
  }
}

function mapTrim(
  document: CompositionDocument,
  timestamp: number,
): PinMapResult {
  const hit = pictureAt(document, timestamp)

  if (!hit) {
    return unmappable('No picture item covers that time.')
  }

  const length = Math.round((timestamp - hit.start) * 100) / 100

  if (length < 1.6) {
    return unmappable('Trim would leave less than 1.6 seconds.')
  }

  const op = { op: 'trim' as const, id: hit.item.id, length }

  return mapped([], [op], op)
}

function mapRetime(
  document: CompositionDocument,
  timestamp: number,
): PinMapResult {
  const hit = pictureAt(document, timestamp)

  if (!hit) {
    return unmappable('No picture item covers that time.')
  }

  const currentRate = hit.item.playbackRate ?? 1.0
  const nextRate = currentRate < 1.25 ? 1.5 : 1.0
  const length = Math.round(hit.item.length * (currentRate / nextRate) * 100) / 100

  if (length < 1.6) {
    return unmappable('Retime would leave less than 1.6 seconds.')
  }

  const op = {
    op: 'retime' as const,
    id: hit.item.id,
    playbackRate: nextRate,
    length,
  }

  return mapped([], [op], op)
}

function mapCaptionEdit(
  document: CompositionDocument,
  timestamp: number,
  note: string | null | undefined,
): PinMapResult {
  if (!note?.trim()) {
    return unmappable('Caption edit needs a note.')
  }

  const index = indexCovering(document.tracks.caption, timestamp)

  if (index === null) {
    return unmappable('No caption covers that time.')
  }

  const patch = {
    op: 'replace',
    path: `/tracks/caption/${index}/text`,
    value: note.trim(),
  }

  return mapped([patch], [], patch)
}

function mapTransitionSwap(
  document: CompositionDocument,
  timestamp: number,
): PinMapResult {
  const hit = pictureAt(document, timestamp)

  if (!hit) {
    return unmappable('No picture item covers that time.')
  }

  if (hit.index === 0) {
    return unmappable('Transition swap needs a join between two shots.')
  }

  const current = hit.item.transition ?? 'cut'
  const next = current === 'cut' ? 'fade' : current === 'fade' ? 'slide' : 'cut'

  const op = {
    op: 'transition' as const,
    id: hit.item.id,
    transition: next as 'cut' | 'fade' | 'slide',
  }

  return mapped([], [op], op)
}

function mapAddBroll(
  document: CompositionDocument,
  timestamp: number,
  note: string | null | undefined,
): PinMapResult {
  if (timestamp < 0 || timestamp >= document.duration) {
    return unmappable('Add b-roll is outside the cut.')
  }

  const item: OverlayItem = {
    id: `ov-${randomBytes(4).toString('hex')}`,
    start: Math.round(timestamp * 100) / 100,
    duration: 1.8,
    label: note?.trim() || 'B-roll',
    x: 74,
    y: 66,
    width: 118,
    opacity: 100,
  }

  const patch = {
    op: 'add',
    path: '/tracks/overlay',
    value: item,
  }

  return mapped([patch], [], patch)
}

function mapRemoveBroll(
  document: CompositionDocument,
  timestamp: number,
): PinMapResult {
  const index = indexCovering(document.tracks.overlay, timestamp)

  if (index === null) {
    return unmappable('No overlay covers that time.')
  }

  const item = document.tracks.overlay[index]!
  const patch = {
    op: 'remove',
    path: `/tracks/overlay/${index}`,
  }

  return mapped([patch], [], { ...patch, id: item.id })
}

export function mapPin(
  composition: CompositionDocument,
  actionTag: PinActionTag,
  timestamp: number,
  note?: string | null,
): PinMapResult {
  const document = normalize(composition)
  const trimmedNote = note?.trim() || null

  switch (actionTag) {
    case 'trim':
      return mapTrim(document, timestamp)
    case 'retime_speed':
      return mapRetime(document, timestamp)
    case 'caption_edit':
      return mapCaptionEdit(document, timestamp, trimmedNote)
    case 'transition_swap':
      return mapTransitionSwap(document, timestamp)
    case 'add_broll':
      return mapAddBroll(document, timestamp, trimmedNote)
    case 'remove_broll':
      return mapRemoveBroll(document, timestamp)
    default:
      return unmappable(`Unknown action tag: ${actionTag}`)
  }
}
