import { createClient, type SupabaseClient } from '@supabase/supabase-js'

function readEnv(name: string): string {
  return process.env[name]?.trim() ?? ''
}

export function getSupabaseUrl(): string {
  return readEnv('SUPABASE_URL')
}

function getSupabaseKey(): string {
  return readEnv('SUPABASE_KEY') || readEnv('SUPABASE_ANON_KEY')
}

export function isSupabaseConfigured(): boolean {
  return Boolean(getSupabaseUrl() && getSupabaseKey())
}

export function createSupabaseAnonClient(): SupabaseClient {
  const url = getSupabaseUrl()
  const anonKey = getSupabaseKey()

  if (!url || !anonKey) {
    throw new Error('SUPABASE_URL and SUPABASE_KEY are required.')
  }

  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export function createSupabaseServiceClient(): SupabaseClient {
  const url = getSupabaseUrl()
  const serviceKey = readEnv('SUPABASE_SERVICE_ROLE_KEY')

  if (!url || !serviceKey) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required.')
  }

  return createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}
