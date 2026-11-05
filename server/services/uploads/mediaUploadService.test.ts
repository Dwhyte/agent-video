import { afterEach, describe, expect, it, vi } from 'vitest'

import { isR2Configured, signObjectGetUrl } from './mediaUploadService'

const storageKey = 'projects/test-edits/reels/test-edits/raw/take.mp4'

afterEach(() => {
  vi.unstubAllEnvs()
})

function stubR2Credentials(): void {
  vi.stubEnv('R2_ACCESS_KEY_ID', 'key')
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret')
  vi.stubEnv('R2_BUCKET', 'agent-videos')
  vi.stubEnv('R2_ENDPOINT', 'https://example.r2.cloudflarestorage.com')
  vi.stubEnv('R2_PUBLIC_URL', '')
  vi.stubEnv('R2_PUBLIC_BASE_URL', '')
}

describe('isR2Configured', () => {
  it('stays on local disk when UPLOAD_STORAGE=local even if R2 credentials are present', () => {
    vi.stubEnv('UPLOAD_STORAGE', 'local')
    stubR2Credentials()

    expect(isR2Configured()).toBe(false)
  })

  it('uses R2 when credentials are set and storage is not forced local', () => {
    vi.stubEnv('UPLOAD_STORAGE', '')
    stubR2Credentials()

    expect(isR2Configured()).toBe(true)
  })
})

describe('signObjectGetUrl', () => {
  it('does not sign an R2 url for local storage', async () => {
    vi.stubEnv('UPLOAD_STORAGE', 'local')
    stubR2Credentials()

    await expect(signObjectGetUrl(storageKey)).resolves.toBe(
      `/api/media/${storageKey}`,
    )
  })
})
