export async function isAuthenticatedSession(): Promise<boolean> {
  if (import.meta.server) {
    return false
  }

  const supabase = useSupabaseClient()
  const { data } = await supabase.auth.getSession()
  return Boolean(data.session)
}

export async function getAccessToken(): Promise<string | null> {
  const supabase = useSupabaseClient()
  const { data } = await supabase.auth.getSession()
  return data.session?.access_token ?? null
}
