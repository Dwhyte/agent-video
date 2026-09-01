export function getAuthCallbackUrl(): string {
  if (import.meta.client && window.location.origin) {
    return `${window.location.origin}/auth/callback`
  }

  const config = useRuntimeConfig()
  const siteUrl = String(config.public.siteUrl || '').replace(/\/$/, '')

  if (siteUrl) {
    return `${siteUrl}/auth/callback`
  }

  return 'http://localhost:3000/auth/callback'
}
