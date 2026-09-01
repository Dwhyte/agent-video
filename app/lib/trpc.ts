import type { AppRouter } from 'agentvideo/trpc'
import { createTRPCClient, httpBatchLink } from '@trpc/client'
import superjson from 'superjson'

export function createTrpcClient(getAccessToken?: () => Promise<string | null | undefined>) {
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: '/api/trpc',
        transformer: superjson,
        async headers() {
          const token = await getAccessToken?.()
          if (!token) {
            return {}
          }

          return {
            Authorization: `Bearer ${token}`,
          }
        },
        fetch(url, options) {
          return fetch(url, {
            ...options,
            credentials: 'include',
          })
        },
      }),
    ],
  })
}

export type TrpcClient = ReturnType<typeof createTrpcClient>
