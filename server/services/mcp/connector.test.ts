import { describe, expect, it } from 'vitest'
import { sanitizeAgentCallPayload } from './agentCallLog'
import { parseAgentvideoHandoff } from './agentTakeHandoff'
import { grokBotReconnectPrompt } from './connectionInstructions'
import { MCP_INSTRUCTIONS } from './instructions'
import { readBearerToken, studioOwnerFallbackActor } from './mcpIdentity'
import {
  authorizationServerMetadata,
  parseOauthAuthorization,
  pkceChallenge,
  pkceMatches,
  protectedResourceMetadata,
} from './oauthPolicy'
import {
  assertRenderContentType,
  assertRenderFilename,
  planRenderUpload,
  refuseMissingRenderObject,
} from './renderUploadPlan'
import { MULTIPART_CHUNK_BYTES, MULTIPART_THRESHOLD_BYTES } from '../../../shared/uploadLimits'
import { sprintReelFilter } from '../studio/studioReelService'
import { ServiceError } from '../../lib/ServiceError'

describe('mcp bearer', () => {
  it('rejects a call with no token when the studio owner fallback is off', () => {
    expect(readBearerToken(undefined, null)).toBeNull()
    expect(studioOwnerFallbackActor(false, 'user-1', null)).toBeNull()
  })

  it('reads a bearer header ahead of a query token', () => {
    expect(readBearerToken('Bearer secret-1', 'query-token')).toBe('secret-1')
  })

  it('copies a query token when the header is absent', () => {
    expect(readBearerToken(undefined, 'query-token')).toBe('query-token')
  })
})

describe('reel scoping', () => {
  it('lists sprint reels for the token user only', () => {
    expect(sprintReelFilter('user-a')).toEqual({
      slug: { not: '' },
      project: { userId: 'user-a' },
      deletedAt: null,
    })
  })
})

describe('render upload plan', () => {
  it('signs a single put for a small mp4', () => {
    expect(planRenderUpload(12)).toEqual({ method: 'single' })
  })

  it('signs every part for a large mp4', () => {
    const size = MULTIPART_THRESHOLD_BYTES + 1
    const plan = planRenderUpload(size)

    expect(plan.method).toBe('multipart')

    if (plan.method === 'multipart') {
      expect(plan.partSizeBytes).toBe(MULTIPART_CHUNK_BYTES)
      expect(plan.partCount).toBe(Math.ceil(size / MULTIPART_CHUNK_BYTES))
    }
  })

  it('rejects a file that is not mp4', () => {
    expect(() => assertRenderFilename('cut.mov')).toThrow(ServiceError)
    expect(() => assertRenderContentType('video/quicktime')).toThrow(ServiceError)
  })

  it('refuses when the file never reached storage', () => {
    expect(() => refuseMissingRenderObject(false)).toThrow(/not found in storage/)
    expect(() => refuseMissingRenderObject(true)).not.toThrow()
  })
})

describe('agentvideo handoff', () => {
  it('extracts v1 fields', () => {
    const text = `--- agentvideo-handoff v1 ---
take_id: take-1
reel_id: reel-1
reel_slug: BUILD-02
filename: cut.mp4
--- end ---`

    expect(parseAgentvideoHandoff(text)).toMatchObject({
      take_id: 'take-1',
      reel_id: 'reel-1',
      reel_slug: 'BUILD-02',
      filename: 'cut.mp4',
    })
  })
})

describe('grok bot reconnect', () => {
  it('tells her to replace the connector', () => {
    const prompt = grokBotReconnectPrompt('https://evie.test/mcp/sse', 'evie_secret')

    expect(prompt).toContain('Replace the Evie custom MCP connector')
    expect(prompt).toContain('Do not add a second connector')
    expect(prompt).toContain('https://evie.test/mcp/sse')
    expect(prompt).toContain('Authorization: Bearer evie_secret')
  })
})

describe('oauth', () => {
  it('publishes authorization server metadata', () => {
    const metadata = authorizationServerMetadata('https://evie.test')

    expect(metadata.authorization_endpoint).toBe('https://evie.test/oauth/mcp/authorize')
    expect(metadata.token_endpoint).toBe('https://evie.test/oauth/mcp/token')
    expect(metadata.code_challenge_methods_supported).toEqual(['S256'])
  })

  it('hides a protected resource path that tries to escape', () => {
    expect(protectedResourceMetadata('https://evie.test', '../secret')).toBeNull()
  })

  it('checks the pkce verifier', () => {
    const verifier = 'a'.repeat(50)
    const challenge = pkceChallenge(verifier)

    expect(pkceMatches(verifier, challenge)).toBe(true)
    expect(pkceMatches(`${verifier}b`, challenge)).toBe(false)
  })

  it('rejects a bad redirect before a code is issued', () => {
    const parsed = parseOauthAuthorization({
      redirect_uri: 'http://evil.example/back',
      client_id: 'evie',
      response_type: 'code',
      code_challenge: 'a'.repeat(43),
    }, 'evie')

    expect(parsed.ok).toBe(false)
  })
})

describe('agent call log', () => {
  it('strips presigned urls', () => {
    expect(sanitizeAgentCallPayload({ url: 'https://signed.example/file', deep_link: '/takes/1' })).toEqual({
      has_url: true,
      deep_link: '/takes/1',
    })
  })
})

describe('server instructions', () => {
  it('tells an agent which file url to fetch', () => {
    expect(MCP_INSTRUCTIONS).toContain('get_media_url')
    expect(MCP_INSTRUCTIONS).toContain('get_original_url')
    expect(MCP_INSTRUCTIONS).toContain('540p')
    expect(MCP_INSTRUCTIONS).toContain('begin_render_upload')
  })
})
