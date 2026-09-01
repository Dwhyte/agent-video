import { createTrpcClient } from '~/lib/trpc'

export default defineNuxtPlugin(() => {
  const supabase = useSupabaseClient()

  const trpc = createTrpcClient(async () => {
    const { data } = await supabase.auth.getSession()
    return data.session?.access_token
  })

  return {
    provide: {
      trpc,
    },
  }
})
