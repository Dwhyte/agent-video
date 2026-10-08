import { protectedResourceMetadata } from '../services/mcp/oauthPolicy'

export default defineEventHandler((event) => {
  const url = getRequestURL(event)
  const path = url.pathname

  if (path !== '/.well-known/oauth-protected-resource' && !path.startsWith('/.well-known/oauth-protected-resource/')) {
    return
  }

  const suffix = path === '/.well-known/oauth-protected-resource'
    ? null
    : path.slice('/.well-known/oauth-protected-resource/'.length)
  const metadata = protectedResourceMetadata(url.origin, suffix)

  if (!metadata) {
    throw createError({ statusCode: 404, message: 'Not found.' })
  }

  return metadata
})
