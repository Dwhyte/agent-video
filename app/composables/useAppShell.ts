import { useAppRealtime } from '~/composables/useAppRealtime'
import { useMe } from '~/features/auth/queries'

export function useAppShell(): void {
  useMe()
  useAppRealtime()
  onMounted(() => { void preloadRouteComponents('/') })
}
