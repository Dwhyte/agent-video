import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { parseEnv } from 'node:util'
const status = JSON.parse(execFileSync('pnpm', ['exec', 'supabase', 'status', '--output-format', 'json'], { encoding: 'utf8' }))
const local = status.env
if (!local?.DB_URL || !local?.API_URL) throw new Error('Start local Supabase first')
if (!['127.0.0.1', 'localhost'].includes(new URL(local.DB_URL).hostname)) throw new Error('Refusing a non-local database')
const existing = existsSync('.env') ? parseEnv(readFileSync('.env', 'utf8')) : {}
const values = { ...existing, DATABASE_URL: local.DB_URL, DIRECT_URL: local.DB_URL,
  SUPABASE_URL: local.API_URL, SUPABASE_KEY: local.ANON_KEY ?? local.PUBLISHABLE_KEY,
  SUPABASE_SERVICE_ROLE_KEY: local.SERVICE_ROLE_KEY ?? local.SECRET_KEY,
  NUXT_DEV_HTTPS: '0', NUXT_PUBLIC_SITE_URL: 'http://localhost:3000', NUXT_PUBLIC_MCP_URL: '',
  R2_ACCOUNT_ID: '', R2_ACCESS_KEY_ID: '', R2_SECRET_ACCESS_KEY: '', R2_BUCKET: '', R2_ENDPOINT: '', R2_PUBLIC_URL: '',
  UPLOAD_STORAGE: 'local',
}
writeFileSync('.env.local', Object.entries(values).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join('\n') + '\n', { mode: 0o600 })
console.log('Updated .env.local for local Supabase. Hosted .env was not changed. Local uploads use .data/uploads.')
