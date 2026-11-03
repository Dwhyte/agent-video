import { readFileSync } from 'node:fs'
import { parseEnv } from 'node:util'
import { spawn } from 'node:child_process'
const local = parseEnv(readFileSync(new URL('../.env.local', import.meta.url), 'utf8'))
for (const key of ['DATABASE_URL', 'DIRECT_URL', 'SUPABASE_URL']) {
  const host = new URL(local[key]).hostname
  if (!['localhost', '127.0.0.1', '[::1]'].includes(host)) throw new Error(`${key} must point to local Supabase`)
}
const [command, ...args] = process.argv.slice(2)
if (!command) throw new Error('Provide a command to run against local Supabase')
const child = spawn(command, args, { stdio: 'inherit', env: { ...process.env, ...local } })
child.on('exit', code => { process.exitCode = code ?? 1 })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => child.kill(signal))
