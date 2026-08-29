import { describe, expect, it } from 'vitest'

import {
  applyPatches,
  execute,
  fixtureDocument,
  mapPin,
} from './index'

describe('mapPin', () => {
  it('trims the picture item under the playhead at 16s', () => {
    const mapped = mapPin(fixtureDocument(), 'trim', 16)

    expect(mapped.status).toBe('mapped')

    const next = execute(fixtureDocument(), mapped.ops)

    expect(next.tracks.picture.find((item) => item.id === 'c1')?.length).toBe(5.6)
  })

  it('flags caption edit without a note as unmappable', () => {
    const mapped = mapPin(fixtureDocument(), 'caption_edit', 16)

    expect(mapped.status).toBe('unmappable')
    expect(mapped.reason).toBe('Caption edit needs a note.')
  })

  it('rewrites the caption covering that time when a note is provided', () => {
    const mapped = mapPin(
      fixtureDocument(),
      'caption_edit',
      16,
      'we built the editor first',
    )

    expect(mapped.status).toBe('mapped')

    const next = applyPatches(fixtureDocument(), mapped.patches)
    const caption = next.tracks.caption.find((item) => item.id === 'v8')

    expect(caption?.text).toBe('we built the editor first')
  })

  it('adds and removes overlay b-roll under the playhead', () => {
    const addMapped = mapPin(
      fixtureDocument(),
      'add_broll',
      11.5,
      'Pricing still',
    )

    expect(addMapped.status).toBe('mapped')

    const afterAdd = applyPatches(fixtureDocument(), addMapped.patches)
    const added = afterAdd.tracks.overlay.find(
      (item) => item.label === 'Pricing still',
    )

    expect(added).toBeDefined()
    expect(added?.start).toBe(11.5)

    const removeMapped = mapPin(afterAdd, 'remove_broll', 11.6)

    expect(removeMapped.status).toBe('mapped')

    const afterRemove = applyPatches(afterAdd, removeMapped.patches)

    expect(
      afterRemove.tracks.overlay.find((item) => item.label === 'Pricing still'),
    ).toBeUndefined()
  })

  it('retimes the covering shot and swaps a join transition', () => {
    const retime = mapPin(fixtureDocument(), 'retime_speed', 16)
    const transition = mapPin(fixtureDocument(), 'transition_swap', 16)

    expect(retime.status).toBe('mapped')
    expect(transition.status).toBe('mapped')

    let next = execute(fixtureDocument(), retime.ops)
    const retimed = next.tracks.picture.find((item) => item.id === 'c1')

    expect(retimed?.playbackRate).toBe(1.5)
    expect(retimed?.length).toBe(6.27)

    next = execute(next, transition.ops)

    expect(next.tracks.picture.find((item) => item.id === 'c1')?.transition).toBe('fade')
  })
})
