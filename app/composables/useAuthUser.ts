import { useMe } from '~/features/auth/queries'
export function useAuthUser() {
  const { data } = useMe()
  return computed(() => data.value ?? null)
}
