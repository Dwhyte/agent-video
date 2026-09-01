import { useMutation, useQueryCache } from '@pinia/colada'
import {
  resolveLandingRoute,
  resolvePostAuthDestination,
  toLandingRouteUserFromAuth,
} from '~/features/onboarding/resolveLandingRoute'
import { getAuthCallbackUrl } from '~/lib/auth-redirect'
import { USER_KEYS } from '~/features/auth/queries'
import type { AuthUser } from '~/types/trpc'

export function useSendMagicLink() {
  const supabase = useSupabaseClient()
  const isPending = ref(false)
  const error = ref<Error | null>(null)

  async function send(email: string, name?: string): Promise<void> {
    isPending.value = true
    error.value = null

    try {
      const { error: otpError } = await supabase.auth.signInWithOtp({
        email: email.trim(),
        options: {
          emailRedirectTo: getAuthCallbackUrl(),
          data: name?.trim() ? { name: name.trim() } : undefined,
        },
      })

      if (otpError) {
        throw otpError
      }
    } catch (err) {
      error.value = err instanceof Error ? err : new Error('Unable to send magic link.')
      throw error.value
    } finally {
      isPending.value = false
    }
  }

  return {
    send,
    isPending,
    error,
  }
}

export function useInitiateGoogleOAuth() {
  const supabase = useSupabaseClient()
  const isPending = ref(false)
  const error = ref<Error | null>(null)

  async function open(): Promise<void> {
    isPending.value = true
    error.value = null

    try {
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: getAuthCallbackUrl(),
        },
      })

      if (oauthError) {
        throw oauthError
      }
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
  const supabase = useSupabaseClient()
  const queryCache = useQueryCache()
  const isPending = ref(false)
  const error = ref<Error | null>(null)

  async function mutateAsync(): Promise<void> {
    isPending.value = true
    error.value = null

    try {
      const { error: signOutError } = await supabase.auth.signOut()
      if (signOutError) {
        throw signOutError
      }
    } finally {
      for (const entry of queryCache.getEntries()) {
        queryCache.remove(entry)
      }
      isPending.value = false
      await navigateTo('/login')
    }
  }

  return {
    mutateAsync,
    isPending,
    error,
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
