import { randomBytes, randomUUID } from 'node:crypto'
import type { Prisma } from '@prisma/client'
import { prisma } from '../../lib/prisma'
import { oauthClientKind, oauthClientRedirectIsAllowed } from './oauthClientRegistry'
import { hashSecret, issueSecret, MCP_SCOPE } from './mcpIdentity'
import {
  oauthRedirect,
  parseOauthAuthorization,
  pkceMatches,
  type PendingOauth,
} from './oauthPolicy'

const CODE_TTL_MS = 5 * 60 * 1000
const PENDING_TTL_MS = 10 * 60 * 1000
const REFRESH_TTL_MS = 365 * 24 * 60 * 60 * 1000
const ACCESS_TTL_SECONDS = 60 * 60 * 24 * 365

function pendingFromPayload(payload: Prisma.JsonValue): PendingOauth | null {
  if (payload === null || typeof payload !== 'object' || Array.isArray(payload)) {
    return null
  }

  const record = payload as Record<string, unknown>
  const clientId = record.clientId
  const redirectUri = record.redirectUri
  const codeChallenge = record.codeChallenge
  const state = record.state

  if (typeof clientId !== 'string' || typeof redirectUri !== 'string' || typeof codeChallenge !== 'string') {
    return null
  }

  if (state !== null && typeof state !== 'string') {
    return null
  }

  return {
    clientId,
    redirectUri,
    codeChallenge,
    state: typeof state === 'string' ? state : null,
  }
}

export async function stashOauthPending(
  query: Record<string, string | undefined>,
  configuredClientId: string,
): Promise<{ requestId: string; redirectHost: string } | { error: string; redirectTo: string | null }> {
  const parsed = parseOauthAuthorization(query, configuredClientId)

  if (!parsed.ok) {
    return { error: parsed.error, redirectTo: null }
  }

  if (!await oauthClientRedirectIsAllowed(parsed.pending.clientId, parsed.pending.redirectUri, configuredClientId)) {
    return { error: 'invalid_request', redirectTo: null }
  }

  const requestId = randomUUID()

  await prisma.mcpOauthPending.create({
    data: {
      id: requestId,
      payload: parsed.pending,
      expiresAt: new Date(Date.now() + PENDING_TTL_MS),
    },
  })

  return {
    requestId,
    redirectHost: new URL(parsed.pending.redirectUri).host,
  }
}

async function pullPending(requestId: string): Promise<PendingOauth | null> {
  const row = await prisma.mcpOauthPending.findUnique({ where: { id: requestId } })

  if (!row) {
    return null
  }

  const consumed = await prisma.mcpOauthPending.deleteMany({ where: { id: requestId } })
  if (consumed.count !== 1) return null

  if (row.expiresAt.getTime() < Date.now()) {
    return null
  }

  return pendingFromPayload(row.payload)
}

export async function approveOauth(userId: string, requestId: string): Promise<string> {
  const pending = await pullPending(requestId)

  if (!pending) {
    throw new Error('The authorization request has expired.')
  }

  const code = randomBytes(32).toString('hex')

  await prisma.mcpOauthCode.create({
    data: {
      id: hashSecret(code),
      userId,
      clientId: pending.clientId,
      redirectUri: pending.redirectUri,
      codeChallenge: pending.codeChallenge,
      expiresAt: new Date(Date.now() + CODE_TTL_MS),
    },
  })

  return oauthRedirect(pending.redirectUri, { code, state: pending.state })
}

export async function denyOauth(requestId: string): Promise<string> {
  const pending = await pullPending(requestId)

  if (!pending) {
    throw new Error('The authorization request has expired.')
  }

  return oauthRedirect(pending.redirectUri, {
    error: 'access_denied',
    state: pending.state,
  })
}

type TokenResponse =
  | { ok: true; body: Record<string, unknown> }
  | { ok: false; status: number; error: string }

async function issueOauthTokens(userId: string, clientId: string, configuredClientId: string): Promise<TokenResponse> {
  const kind = oauthClientKind(clientId, configuredClientId)
  if (!kind) return { ok: false, status: 401, error: 'invalid_client' }
  const secret = issueSecret()

  await prisma.mcpToken.create({
    data: {
      userId,
      name: kind === 'claude' ? 'Claude' : 'Grok',
      kind,
      expiresAt: new Date(Date.now() + ACCESS_TTL_SECONDS * 1000),
      secretHash: hashSecret(secret),
    },
  })

  const refresh = randomBytes(32).toString('hex')

  await prisma.mcpOauthRefresh.create({
    data: {
      id: hashSecret(refresh),
      userId,
      clientId,
      expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
    },
  })

  return {
    ok: true,
    body: {
      access_token: secret,
      token_type: 'Bearer',
      expires_in: ACCESS_TTL_SECONDS,
      refresh_token: refresh,
      scope: MCP_SCOPE,
    },
  }
}

export async function exchangeOauthToken(
  input: Record<string, string | undefined>,
  configuredClientId: string,
): Promise<TokenResponse> {
  const grant = input.grant_type

  if (grant === 'authorization_code') {
    return authorizationCode(input, configuredClientId)
  }

  if (grant === 'refresh_token') {
    return refreshToken(input, configuredClientId)
  }

  return { ok: false, status: 400, error: 'unsupported_grant_type' }
}

async function authorizationCode(
  input: Record<string, string | undefined>,
  configuredClientId: string,
): Promise<TokenResponse> {
  const code = input.code
  const verifier = input.code_verifier
  const redirectUri = input.redirect_uri
  const clientId = input.client_id

  if (!code || !verifier || !redirectUri || !clientId) {
    return { ok: false, status: 400, error: 'invalid_request' }
  }

  if (!oauthClientKind(clientId, configuredClientId)) {
    return { ok: false, status: 401, error: 'invalid_client' }
  }

  const row = await prisma.mcpOauthCode.findUnique({ where: { id: hashSecret(code) } })

  if (!row) {
    return { ok: false, status: 400, error: 'invalid_grant' }
  }

  const consumed = await prisma.mcpOauthCode.deleteMany({ where: { id: row.id } })
  if (consumed.count !== 1) return { ok: false, status: 400, error: 'invalid_grant' }

  if (
    row.expiresAt.getTime() < Date.now()
    || row.redirectUri !== redirectUri
    || row.clientId !== clientId
    || !pkceMatches(verifier, row.codeChallenge)
  ) {
    return { ok: false, status: 400, error: 'invalid_grant' }
  }

  return issueOauthTokens(row.userId, clientId, configuredClientId)
}

async function refreshToken(
  input: Record<string, string | undefined>,
  configuredClientId: string,
): Promise<TokenResponse> {
  const refresh = input.refresh_token
  const clientId = input.client_id

  if (!refresh || !clientId) {
    return { ok: false, status: 400, error: 'invalid_request' }
  }

  if (!oauthClientKind(clientId, configuredClientId)) {
    return { ok: false, status: 401, error: 'invalid_client' }
  }

  const row = await prisma.mcpOauthRefresh.findUnique({ where: { id: hashSecret(refresh) } })

  if (!row || row.clientId !== clientId || row.expiresAt.getTime() < Date.now()) {
    if (row) {
      if (row.expiresAt.getTime() < Date.now()) await prisma.mcpOauthRefresh.deleteMany({ where: { id: row.id } })
    }

    return { ok: false, status: 400, error: 'invalid_grant' }
  }

  const consumed = await prisma.mcpOauthRefresh.deleteMany({ where: { id: row.id } })
  if (consumed.count !== 1) return { ok: false, status: 400, error: 'invalid_grant' }

  return issueOauthTokens(row.userId, clientId, configuredClientId)
}
