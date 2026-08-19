import type { AppRouter } from 'agentvideo/trpc'
import { createTRPCClient, httpBatchLink } from '@trpc/client'
import superjson from 'superjson'

export function createTrpcClient() {
  return createTRPCClient<AppRouter>({
    links: [
      httpBatchLink({
        url: '/api/trpc',
        transformer: superjson,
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
