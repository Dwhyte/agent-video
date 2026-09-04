import { describe, expect, it } from 'vitest'

import { splitReasoningLines } from '../../../app/lib/chat/splitReasoning'

describe('splitReasoningLines', () => {
  it('splits sentences and paragraphs', () => {
    expect(
      splitReasoningLines(
        'Reading the reel first. Then I will check captions.\n\nPlanning a short answer.',
      ),
    ).toEqual([
      'Reading the reel first.',
      'Then I will check captions.',
      'Planning a short answer.',
    ])
  })

  it('keeps an unfinished last line', () => {
    expect(splitReasoningLines('Looking at the latest version')).toEqual([
      'Looking at the latest version',
    ])
  })
})
