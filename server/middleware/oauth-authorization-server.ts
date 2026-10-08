import { authorizationServerMetadata } from '../services/mcp/oauthPolicy'

export default defineEventHandler((event) => {
  const path = getRequestURL(event).pathname

  if (path === '/.well-known/oauth-authorization-server' || path.startsWith('/.well-known/oauth-authorization-server/')) {
    return authorizationServerMetadata(getRequestURL(event).origin)
  }
})
