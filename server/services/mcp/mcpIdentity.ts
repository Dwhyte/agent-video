import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export const MCP_SCOPE = 'mcp'

export const GROK_OAUTH_CLIENT_ID = 'https://grok.com/oauth/mcp-client.json'

export const PRESIGN_TTL_MINUTES = 15

export const READ_URL_TTL_MINUTES = 60

export type McpConnectionKind = 'grok_bot' | 'grok' | 'claude' | 'chatgpt'

export type McpActor = {
  userId: string
  tokenId: string | null
  tokenName: string
}

export function hashSecret(secret: string): string {
  return createHash('sha256').update(secret).digest('hex')
}

export function issueSecret(): string {
  return `evie_${randomBytes(32).toString('base64url')}`
}

export function readBearerToken(
  authorization: string | undefined,
  queryToken?: string | null,
): string | null {
  if (typeof authorization === 'string' && authorization.startsWith('Bearer ')) {
    const value = authorization.slice('Bearer '.length).trim()

    if (value !== '') {
      return value
    }
  }

  if (typeof queryToken === 'string' && queryToken.trim() !== '') {
    return queryToken.trim()
  }

  return null
}

export function studioOwnerFallbackActor(
  allow: boolean,
  ownerId: string,
  bearer: string | null,
): McpActor | null {
  if (bearer !== null || !allow || ownerId.trim() === '') {
    return null
  }

  return {
    userId: ownerId.trim(),
    tokenId: null,
    tokenName: 'studio-owner',
  }
}

export function secretsMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left)
  const rightBuffer = Buffer.from(right)

  if (leftBuffer.length !== rightBuffer.length) {
    return false
  }

  return timingSafeEqual(leftBuffer, rightBuffer)
}
