import { getAuth } from '../../lib/auth'
import { authorizePrivateChannel } from '../../lib/broadcast'
import { getReelForUser } from '../../services/reels/reelService'
import { ServiceError } from '../../lib/ServiceError'

type AuthBody = {
  socket_id?: string
  channel_name?: string
}

function parseReelId(channelName: string): string | null {
  const match = /^private-reels\.(.+)$/.exec(channelName)

  return match?.[1] ?? null
}

function parseUserId(channelName: string): string | null {
  const match = /^private-users\.(.+)$/.exec(channelName)

  return match?.[1] ?? null
}

export default defineEventHandler(async (event) => {
  const session = await getAuth(event).api.getSession({
    headers: event.headers,
  })

  if (!session?.user?.id) {
    throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
  }

  const body = await readBody<AuthBody>(event)
  const socketId = body.socket_id?.trim()
  const channelName = body.channel_name?.trim()

  if (!socketId || !channelName) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid auth payload' })
  }

  const reelId = parseReelId(channelName)

  if (reelId) {
    try {
      await getReelForUser(session.user.id, reelId)
    } catch (error) {
      if (error instanceof ServiceError && error.code === 'NOT_FOUND') {
        throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
      }

      throw error
    }
  } else {
    const userId = parseUserId(channelName)

    if (!userId || userId !== session.user.id) {
      throw createError({ statusCode: 403, statusMessage: 'Forbidden' })
    }
  }

  const auth = authorizePrivateChannel(socketId, channelName)

  if (!auth) {
    throw createError({ statusCode: 503, statusMessage: 'Broadcasting unavailable' })
  }

  return auth
})
