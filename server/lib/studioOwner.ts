import { ServiceError } from './ServiceError'

export function getStudioOwnerUserId(): string {
  const id =
    process.env.STUDIO_OWNER_USER_ID?.trim()
    ?? process.env.NUXT_STUDIO_OWNER_USER_ID?.trim()

  if (!id) {
    throw new ServiceError(
      'FAILED_PRECONDITION',
      'STUDIO_OWNER_USER_ID is not configured for MCP studio tools.',
    )
  }

  return id
}
