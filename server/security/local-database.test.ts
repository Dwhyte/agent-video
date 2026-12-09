import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const enabled = process.env.RUN_LOCAL_DB_SECURITY_TESTS === '1'

describe.skipIf(!enabled)('local database access boundaries', () => {
  let db: PrismaClient
  let admin: SupabaseClient
  let userId: string
  let token: string
  let reelId: string
  let tables: { tablename: string; rowsecurity: boolean }[]

  beforeAll(async () => {
    for (const key of ['DATABASE_URL', 'DIRECT_URL', 'SUPABASE_URL']) {
      if (!['127.0.0.1', 'localhost', '[::1]'].includes(new URL(process.env[key] ?? '').hostname)) {
        throw new Error('Security integration tests require local Supabase')
      }
    }
    db = new PrismaClient()
    admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const email = `security-${randomUUID()}@example.test`
    const password = `${randomUUID()}Aa!`
    const created = await admin.auth.admin.createUser({ email, password, email_confirm: true })
    if (created.error) throw created.error
    userId = created.data.user.id
    await db.user.create({ data: { id: userId, name: 'Security fixture', email } })
    const project = await db.project.create({ data: { userId, name: 'Security fixture', slug: randomUUID() } })
    const reel = await db.reel.create({ data: { projectId: project.id, slug: randomUUID() } })
    reelId = reel.id
    const client = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_KEY!, { auth: { persistSession: false } })
    const signedIn = await client.auth.signInWithPassword({ email, password })
    if (signedIn.error) throw signedIn.error
    token = signedIn.data.session!.access_token
    tables = await db.$queryRawUnsafe('SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname=\'public\'')
  }, 60_000)

  afterAll(async () => {
    if (userId) {
      await db.user.deleteMany({ where: { id: userId } })
      const removed = await admin.auth.admin.deleteUser(userId)
      if (removed.error) throw removed.error
    }
    await db?.$disconnect()
  })

  it('enables RLS on every public application table, including migration metadata', () => {
    expect(tables.map(table => table.tablename).sort()).toEqual([
      '_prisma_migrations', 'agent_calls', 'agent_conversation_messages', 'agent_conversations',
      'checks', 'footage_usages', 'library_assets', 'mcp_oauth_codes', 'mcp_oauth_pendings',
      'mcp_oauth_refreshes', 'mcp_sse_messages', 'mcp_sse_sessions', 'mcp_tokens', 'projects', 'reels',
      'review_batches', 'takes', 'users',
    ].sort())
    expect(tables.filter(table => !table.rowsecurity)).toEqual([])
  })

  it('denies every direct table privilege to anonymous and authenticated browser roles', async () => {
    const grants = await db.$queryRawUnsafe<{ tablename: string; role: string; privilege: string }[]>(`
      SELECT tablename, role, privilege
      FROM pg_tables
      CROSS JOIN unnest(ARRAY['anon', 'authenticated']) AS role
      CROSS JOIN unnest(ARRAY['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER']) AS privilege
      WHERE schemaname='public'
      AND has_table_privilege(role, format('public.%I', tablename), privilege)
    `)
    expect(grants).toEqual([])
  })

  it('blocks real Data API reads with both an anon key and a signed-in JWT', async () => {
    const verified = await admin.auth.getUser(token)
    expect(verified.data.user?.id).toBe(userId)
    for (const table of ['users', 'mcp_tokens', 'mcp_oauth_codes', 'agent_conversations', 'checks', 'review_batches', '_prisma_migrations']) {
      for (const authorization of [process.env.SUPABASE_KEY!, token]) {
        const response = await fetch(`${process.env.SUPABASE_URL}/rest/v1/${table}?select=*&limit=1`, {
          headers: { apikey: process.env.SUPABASE_KEY!, Authorization: `Bearer ${authorization}` },
          signal: AbortSignal.timeout(30_000),
        })
        expect([401, 403, 404], `${table}: direct browser read must fail`).toContain(response.status)
      }
    }
  }, 60_000)

  it('preserves server-side Prisma reads and writes used by tRPC and Trigger', async () => {
    await db.user.update({ where: { id: userId }, data: { name: 'Updated through server' } })
    expect((await db.user.findUniqueOrThrow({ where: { id: userId } })).name).toBe('Updated through server')
  })

  it('retains private realtime ownership checks while denying other users and reels', async () => {
    const check = async (subject: string, topic: string) => db.$transaction(async tx => {
      await tx.$executeRawUnsafe('SET LOCAL ROLE authenticated')
      await tx.$queryRaw`SELECT set_config('request.jwt.claims', ${JSON.stringify({ sub: subject, role: 'authenticated' })}, true)`
      const result = await tx.$queryRaw<{ allowed: boolean }[]>`SELECT public.can_subscribe_realtime_topic(${topic}) AS allowed`
      return result[0]!.allowed
    })
    expect(await check(userId, `users:${userId}`)).toBe(true)
    expect(await check(userId, `reels:${reelId}`)).toBe(true)
    expect(await check(randomUUID(), `users:${userId}`)).toBe(false)
    expect(await check(randomUUID(), `reels:${reelId}`)).toBe(false)
    expect(await check(userId, 'users:not-a-uuid')).toBe(false)
    const policies = await db.$queryRawUnsafe<{ policyname: string }[]>("SELECT policyname FROM pg_policies WHERE schemaname='realtime' AND tablename='messages'")
    expect(policies.some(policy => policy.policyname === 'authenticated can receive app broadcasts')).toBe(true)
  })

  it('does not automatically grant browser roles access to future tables', async () => {
    const rollback = new Error('rollback security probe')
    await expect(db.$transaction(async tx => {
      const table = `security_probe_${randomUUID().replaceAll('-', '')}`
      await tx.$executeRawUnsafe(`CREATE TABLE public."${table}" (id integer)`)
      const grants = await tx.$queryRawUnsafe<{ exposed: boolean }[]>(`
        SELECT has_table_privilege('anon', 'public.${table}', 'SELECT')
          OR has_table_privilege('authenticated', 'public.${table}', 'INSERT') AS exposed
      `)
      expect(grants[0]!.exposed).toBe(false)
      throw rollback
    })).rejects.toBe(rollback)
  })
})
