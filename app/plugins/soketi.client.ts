import Pusher from 'pusher-js'

export default defineNuxtPlugin(() => {
  const config = useRuntimeConfig()
  const pusherKey = config.public.pusherKey

  if (!pusherKey) {
    return {
      provide: {
        pusher: null as Pusher | null,
      },
    }
  }

  const scheme = config.public.pusherScheme || 'http'
  const port = Number.parseInt(config.public.pusherPort || '6001', 10)

  const pusher = new Pusher(pusherKey, {
    cluster: 'mt1',
    wsHost: config.public.pusherHost || '127.0.0.1',
    wsPort: port,
    wssPort: port,
    forceTLS: scheme === 'https',
    enabledTransports: ['ws', 'wss'],
    disableStats: true,
    authorizer: (channel) => ({
      authorize: (socketId, callback) => {
        void fetch('/api/broadcasting/auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
          body: JSON.stringify({
            socket_id: socketId,
            channel_name: channel.name,
          }),
        })
          .then(async (response) => {
            if (!response.ok) {
              throw new Error(`Broadcast auth failed (${response.status})`)
            }

            return response.json() as Promise<{ auth: string; channel_data?: string }>
          })
          .then((data) => {
            callback(null, data)
          })
          .catch((error: Error) => {
            callback(error, null)
          })
      },
    }),
  })

  return {
    provide: {
      pusher,
    },
  }
})
