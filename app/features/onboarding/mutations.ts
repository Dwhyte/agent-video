import { useMutation, useQueryCache } from '@pinia/colada'
import { USER_KEYS } from '~/features/auth/queries'
export function useSaveOnboardingName() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: (name: string) => $trpc.account.saveOnboardingName.mutate({ name }),
    onSuccess: () => cache.invalidateQueries({ key: USER_KEYS.me() }),
  })
}
export function useCompleteOnboarding() {
  const { $trpc } = useNuxtApp()
  const cache = useQueryCache()
  return useMutation({
    mutation: () => $trpc.account.completeOnboarding.mutate(),
    onSuccess: () => cache.invalidateQueries({ key: USER_KEYS.me() }),
  })
}
