import { createHash } from 'node:crypto'
import { MCP_SCOPE, GROK_OAUTH_CLIENT_ID } from './mcpIdentity'

export type PendingOauth = {
  clientId: string
  redirectUri: string
  codeChallenge: string
  state: string | null
}

const VERIFIER_PATTERN = /^[A-Za-z0-9\-._~]{43,128}$/

export function pkceChallenge(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url')
}

export function pkceMatches(verifier: string, challenge: string): boolean {
  if (!VERIFIER_PATTERN.test(verifier)) {
    return false
  }

  return pkceChallenge(verifier) === challenge
}

export function redirectUriIsAllowed(redirectUri: string): boolean {
  let url: URL

  try {
    url = new URL(redirectUri)
  } catch {
    return false
  }

  if (url.username !== '' || url.password !== '' || url.hash !== '') {
    return false
  }

  if (url.protocol === 'https:') {
    return true
  }

  return url.protocol === 'http:' && (url.hostname === 'localhost' || url.hostname === '127.0.0.1')
}

export function clientIdIsAllowed(clientId: string, configuredClientId: string): boolean {
  const allowed = [configuredClientId, GROK_OAUTH_CLIENT_ID].filter((value) => value !== '')

  return allowed.includes(clientId)
}

export function scopeIsAllowed(scope: string): boolean {
  if (scope.trim() === '') {
    return true
  }

  return scope.trim().split(/\s+/).includes(MCP_SCOPE)
}

export type OauthParseResult =
  | { ok: true; pending: PendingOauth }
  | { ok: false; error: string; redirect: boolean }

export function parseOauthAuthorization(
  query: Record<string, string | undefined>,
  configuredClientId: string,
): OauthParseResult {
  const redirectUri = query.redirect_uri

  if (!redirectUri || !redirectUriIsAllowed(redirectUri)) {
    return { ok: false, error: 'invalid_request', redirect: false }
  }

  const clientId = query.client_id

  if (!clientId || !clientIdIsAllowed(clientId, configuredClientId)) {
    return { ok: false, error: 'unauthorized_client', redirect: true }
  }

  if (query.response_type !== 'code') {
    return { ok: false, error: 'unsupported_response_type', redirect: true }
  }

  const method = (query.code_challenge_method ?? 'S256').toUpperCase()

  if (method !== 'S256') {
    return { ok: false, error: 'invalid_request', redirect: true }
  }

  const codeChallenge = query.code_challenge

  if (!codeChallenge || !VERIFIER_PATTERN.test(codeChallenge)) {
    return { ok: false, error: 'invalid_request', redirect: true }
  }

  const scope = query.scope ?? MCP_SCOPE

  if (!scopeIsAllowed(scope)) {
    return { ok: false, error: 'invalid_scope', redirect: true }
  }

  const state = query.state ?? null

  return {
    ok: true,
    pending: {
      clientId,
      redirectUri,
      codeChallenge,
      state: state === '' ? null : state,
    },
  }
}

export function oauthRedirect(redirectUri: string, params: Record<string, string | null | undefined>): string {
  const url = new URL(redirectUri)

  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value !== '') {
      url.searchParams.set(key, value)
    }
  }

  return url.toString()
}

export function authorizationServerMetadata(issuer: string): Record<string, unknown> {
  const base = issuer.replace(/\/$/, '')

  return {
    issuer: base,
    authorization_endpoint: `${base}/oauth/mcp/authorize`,
    token_endpoint: `${base}/oauth/mcp/token`,
    response_types_supported: ['code'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: [MCP_SCOPE],
  }
}

export function protectedResourceMetadata(issuer: string, resourcePath?: string | null): Record<string, unknown> | null {
  if (typeof resourcePath === 'string' && (resourcePath.includes('..') || resourcePath.includes('://'))) {
    return null
  }

  const base = issuer.replace(/\/$/, '')
  const resource = resourcePath && resourcePath !== ''
    ? `${base}/${resourcePath.replace(/^\//, '')}`
    : `${base}/mcp`

  return {
    resource,
    authorization_servers: [base],
    scopes_supported: [MCP_SCOPE],
    bearer_methods_supported: ['header'],
  }
}
