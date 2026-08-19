import {
  resolvePostAuthDestinationForUser,
} from '~/features/auth/mutations'
import { finalizeAuthSession } from '~/features/auth/queries'
import { consumeRedirectAfterLogin } from '~/lib/auth-storage'

export async function completeAuthAndRedirect(): Promise<void> {
  const route = useRoute()
  const user = await finalizeAuthSession()

  if (!user) {
    await navigateTo('/login', { replace: true })
    return
  }

  const storedRedirect = consumeRedirectAfterLogin()
  const queryRedirect =
    typeof route.query.redirect === 'string' ? route.query.redirect : null

  const destination = resolvePostAuthDestinationForUser(
    user,
    storedRedirect,
    queryRedirect,
  )

  await navigateTo(destination, { replace: true })
}
