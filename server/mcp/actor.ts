import type { H3Event } from 'h3'
import { ServiceError } from '../lib/ServiceError'
import {
  readBearerToken,
  studioOwnerFallbackActor,
  type McpActor,
} from '../services/mcp/mcpIdentity'
import { findActorBySecret } from '../services/mcp/mcpTokenService'

export async function attachMcpActor(event: H3Event): Promise<void> {
  const config = useRuntimeConfig()
  const query = getQuery(event)
  const queryToken = typeof query.token === 'string' ? query.token : null
  const bearer = readBearerToken(getHeader(event, 'authorization'), queryToken)
  const allowOwner = config.mcpAllowStudioOwner === true
  const ownerId = typeof config.studioOwnerUserId === 'string' ? config.studioOwnerUserId : ''
  const fallback = studioOwnerFallbackActor(allowOwner, ownerId, bearer)

  if (!bearer) {
    if (!fallback) {
      throw createError({ statusCode: 401, statusMessage: 'Unauthenticated.', message: 'Unauthenticated.' })
    }

    event.context.mcpActor = fallback

    return
  }

  const actor = await findActorBySecret(bearer)

  if (!actor) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthenticated.', message: 'Unauthenticated.' })
  }

  event.context.mcpActor = actor
}

export function currentMcpActor(): McpActor {
  const actor = useEvent().context.mcpActor as McpActor | undefined

  if (!actor) {
    throw new ServiceError('UNAUTHENTICATED', 'Unauthenticated.', 401)
  }

  return actor
}
