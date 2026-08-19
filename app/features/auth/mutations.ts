import { useMutation, useQueryCache } from '@pinia/colada'
import {
  resolveLandingRoute,
  resolvePostAuthDestination,
  toLandingRouteUserFromAuth,
} from '~/features/onboarding/resolveLandingRoute'
import { USER_KEYS } from '~/features/auth/queries'
import { authClient } from '~/lib/auth-client'
import type { AuthUser } from '~/types/trpc'

export function useSendMagicLink() {
  const { $trpc } = useNuxtApp()

  const mutation = useMutation({
    mutation: (input: { email: string; name?: string }) =>
      $trpc.auth.sendMagicLink.mutate(input),
  })

  async function send(email: string, name?: string): Promise<void> {
    await mutation.mutateAsync({ email, name })
  }

  return {
    send,
    isPending: mutation.isLoading,
    error: mutation.error,
  }
}

export function useVerifyMagicLink() {
  const queryCache = useQueryCache()
  const { $trpc } = useNuxtApp()

  const mutation = useMutation({
    mutation: (token: string) => $trpc.auth.verifyMagicLink.mutate({ token }),
    onSuccess: async () => {
      await queryCache.invalidateQueries({ key: USER_KEYS.me() })
    },
  })

  return {
    verify: mutation.mutateAsync,
    isPending: mutation.isLoading,
    error: mutation.error,
  }
}

export function useInitiateGoogleOAuth() {
  const isPending = ref(false)
  const error = ref<Error | null>(null)

  async function open(): Promise<void> {
    isPending.value = true
    error.value = null

    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: '/auth/google/callback',
      })
    } catch (err) {
      error.value =
        err instanceof Error
          ? err
          : new Error('Unable to start Google sign-in.')
      throw error.value
    } finally {
      isPending.value = false
    }
  }

  return {
    open,
    isPending,
    error,
  }
}

export function useCompleteName() {
  const queryCache = useQueryCache()
  const { $trpc } = useNuxtApp()

  return useMutation({
    mutation: (name: string) => $trpc.account.completeName.mutate({ name }),
    onSuccess: async () => {
      await queryCache.invalidateQueries({ key: USER_KEYS.me() })
    },
  })
}

export function useLogout() {
  const queryCache = useQueryCache()
  const { $trpc } = useNuxtApp()

  const mutation = useMutation({
    mutation: () => $trpc.auth.logout.mutate(undefined),
    onSettled: async () => {
      for (const entry of queryCache.getEntries()) {
        queryCache.remove(entry)
      }
      await navigateTo('/login')
    },
  })

  return {
    mutateAsync: mutation.mutateAsync,
    isPending: mutation.isLoading,
    error: mutation.error,
  }
}

export function resolvePostAuthRoute(user: AuthUser): string {
  return resolveLandingRoute(toLandingRouteUserFromAuth(user))
}

export function resolvePostAuthDestinationForUser(
  user: AuthUser,
  storedRedirect?: string | null,
  queryRedirect?: string | null,
): string {
  return resolvePostAuthDestination(
    toLandingRouteUserFromAuth(user),
    storedRedirect,
    queryRedirect,
  )
}
