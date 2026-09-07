import { describe, expect, it } from 'vitest'

import { isTranscribeRun, isTranscribeRunActive } from './reelRun'

describe('reelRun', () => {
  it('detects transcribe runs from revision kind and headline', () => {
    expect(
      isTranscribeRun({
        kind: 'revision',
        status: 'running',
        headline: 'Transcribing 2 of 5 takes…',
      }),
    ).toBe(true)
  })

  it('ignores the initial generate pending run', () => {
    expect(
      isTranscribeRun({
        kind: 'initial_generate',
        status: 'pending',
        headline: 'Ready to run',
      }),
    ).toBe(false)
  })

  it('treats queued transcribe runs as active', () => {
    expect(
      isTranscribeRunActive({
        kind: 'revision',
        status: 'queued',
        headline: 'Transcribing your take…',
      }),
    ).toBe(true)
  })
})
