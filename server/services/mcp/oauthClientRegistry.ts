import { GROK_OAUTH_CLIENT_ID } from './mcpIdentity'
export const CLAUDE_OAUTH_CLIENT_ID = 'https://claude.ai/oauth/mcp-oauth-client-metadata'
const metadataCache = new Map<string, { expiresAt: number; redirects: string[] }>()

export function oauthClientKind(clientId: string, configuredClientId: string): 'claude' | 'grok' | null {
  if (clientId === CLAUDE_OAUTH_CLIENT_ID) return 'claude'
  if (clientId === GROK_OAUTH_CLIENT_ID || (configuredClientId !== '' && clientId === configuredClientId)) return 'grok'
  return null
}

export async function oauthClientRedirectIsAllowed(clientId: string, redirectUri: string, configuredClientId: string): Promise<boolean> {
  if (!oauthClientKind(clientId, configuredClientId)) return false
  if (clientId === configuredClientId) return true
  let metadata = metadataCache.get(clientId)
  if (!metadata || metadata.expiresAt <= Date.now()) {
    try {
      // Only the two fixed provider metadata URLs above can reach this fetch.
      const response = await fetch(clientId, { headers: { Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(5000) })
      if (!response.ok) return false
      const value = await response.json() as Record<string, unknown>
      if (value.client_id !== clientId || value.token_endpoint_auth_method !== 'none' || !Array.isArray(value.redirect_uris) || !value.redirect_uris.every(uri => typeof uri === 'string')) return false
      metadata = { redirects: value.redirect_uris as string[], expiresAt: Date.now() + 300_000 }
      metadataCache.set(clientId, metadata)
    } catch { return false }
  }
  return metadata.redirects.includes(redirectUri)
}
