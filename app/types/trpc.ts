import type { inferRouterOutputs } from '@trpc/server'
import type { AppRouter } from 'agentvideo/trpc'
import type { TrpcClient } from '~/lib/trpc'

type RouterOutputs = inferRouterOutputs<AppRouter>

declare module '#app' {
  interface NuxtApp {
    $trpc: TrpcClient
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $trpc: TrpcClient
  }
}

export type AuthUser = RouterOutputs['user']['me']
export type DemoHello = RouterOutputs['demo']['hello']
