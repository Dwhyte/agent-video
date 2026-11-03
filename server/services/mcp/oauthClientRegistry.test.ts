import { afterEach, expect, it, vi } from 'vitest'
afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })
it('does not fetch metadata for arbitrary client URLs', async () => {
  const fetcher = vi.fn()
  vi.stubGlobal('fetch', fetcher)
  const registry = await import('./oauthClientRegistry')
  expect(await registry.oauthClientRedirectIsAllowed('https://attacker.example/metadata', 'https://attacker.example/callback', 'evie')).toBe(false)
  expect(fetcher).not.toHaveBeenCalled()
})
it('validates Claude metadata and caches only the registered redirect list', async () => {
  const clientId = 'https://claude.ai/oauth/mcp-oauth-client-metadata'
  const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ client_id: clientId, token_endpoint_auth_method: 'none', redirect_uris: ['https://claude.ai/callback'] }) })
  vi.stubGlobal('fetch', fetcher)
  const registry = await import('./oauthClientRegistry')
  expect(registry.oauthClientKind(clientId, 'evie')).toBe('claude')
  expect(await registry.oauthClientRedirectIsAllowed(clientId, 'https://claude.ai/callback', 'evie')).toBe(true)
  expect(await registry.oauthClientRedirectIsAllowed(clientId, 'https://attacker.example/callback', 'evie')).toBe(false)
  expect(fetcher).toHaveBeenCalledTimes(1)
  expect(fetcher).toHaveBeenCalledWith(clientId, expect.objectContaining({ redirect: 'error' }))
})
it('fails closed when metadata identifies a different client', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ client_id: 'other', token_endpoint_auth_method: 'none', redirect_uris: ['https://claude.ai/callback'] }) }))
  const registry = await import('./oauthClientRegistry')
  expect(await registry.oauthClientRedirectIsAllowed(registry.CLAUDE_OAUTH_CLIENT_ID, 'https://claude.ai/callback', 'evie')).toBe(false)
})
it('recognizes the configured Grok client without fetching arbitrary metadata', async () => {
  const registry = await import('./oauthClientRegistry')
  expect(registry.oauthClientKind('evie', 'evie')).toBe('grok')
  expect(registry.oauthClientKind('', '')).toBeNull()
  expect(await registry.oauthClientRedirectIsAllowed('evie', 'https://grok.com/callback', 'evie')).toBe(true)
})
