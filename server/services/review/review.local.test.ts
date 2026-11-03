import { randomUUID } from 'node:crypto'
import { beforeAll, afterAll, describe, it, expect, vi } from 'vitest'
import { createClient } from '@supabase/supabase-js'
import { prisma } from '../../lib/prisma'
import { createNote, queueReviewBatch, getReviewBatch, updateReviewBatch, recordCheckReply, disputeReply } from './reviewService'
import { loadReelChatHistory, sendChatMessage } from '../ai/chatAgent'
import { exchangeOauthToken } from '../mcp/oauthExchange'
import { hashSecret } from '../mcp/mcpIdentity'
import { pkceChallenge } from '../mcp/oauthPolicy'
import { CLAUDE_OAUTH_CLIENT_ID } from '../mcp/oauthClientRegistry'
import { setProjectAgent, deleteProjectTakes, projectReview } from './projectService'
vi.mock('../../lib/broadcast', () => ({ broadcast: vi.fn(), userChannel: (id: string) => `users:${id}` }))
const enabled = process.env.RUN_LOCAL_DB_SECURITY_TESTS === '1'

describe.skipIf(!enabled)('local review lifecycle', () => {
  const users: string[] = []
  let projectId: string, otherProjectId: string, reelId: string, takeId: string, renderId: string, tokenId: string, wrongKindId: string, batchId: string
  let notes: string[]
  const admin = () => createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false, autoRefreshToken: false } })
  beforeAll(async () => {
    for (const key of ['DATABASE_URL','DIRECT_URL','SUPABASE_URL']) {
      if (!['localhost','127.0.0.1','[::1]'].includes(new URL(process.env[key] ?? '').hostname)) throw new Error('Review integration tests require local Supabase')
    }
    for (let i = 0; i < 2; i++) {
      const email = `review-${randomUUID()}@example.test`
      const result = await admin().auth.admin.createUser({ email, email_confirm: true })
      if (result.error) throw result.error
      users.push(result.data.user.id)
      await prisma.user.create({ data: { id: result.data.user.id, email, name: 'Review fixture' } })
    }
    const token = await prisma.mcpToken.create({ data: { userId: users[0]!, name: 'Claude', kind: 'claude', secretHash: randomUUID() } })
    tokenId = token.id
    wrongKindId = (await prisma.mcpToken.create({ data: { userId: users[0]!, name: 'Grok', kind: 'grok', secretHash: randomUUID() } })).id
    const project = await prisma.project.create({ data: { userId: users[0]!, slug: randomUUID(), name: 'Review fixture', agentConnectionId: tokenId } })
    projectId = project.id
    otherProjectId = (await prisma.project.create({ data: { userId: users[1]!, slug: randomUUID(), name: 'Other user' } })).id
    const reel = await prisma.reel.create({ data: { projectId, slug: randomUUID() } })
    reelId = reel.id
    const base = { reelId, filename: 'fixture.mp4', mediaType: 'video/mp4', sizeBytes: 100n, originalR2Key: 'test/fixture.mp4', proxyStatus: 'ready' as const }
    takeId = (await prisma.take.create({ data: base })).id
    renderId = (await prisma.take.create({ data: { ...base, role: 'render' } })).id
  }, 60_000)
  afterAll(async () => {
    for (const id of users) {
      await prisma.user.deleteMany({ where: { id } })
      const result = await admin().auth.admin.deleteUser(id)
      if (result.error) throw result.error
    }
    await prisma.$disconnect()
  }, 60_000)

  it('rejects cross-user reads, connections, and note creation', async () => {
    await expect(projectReview(users[1]!, projectId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(setProjectAgent(users[1]!, otherProjectId, tokenId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(createNote(users[1]!, { takeId, timeSeconds: 1, text: 'Not mine' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(createNote(users[0]!, { takeId, timeSeconds: -1, text: 'Invalid' })).rejects.toMatchObject({ code: 'BAD_USER_INPUT' })
  })
  it('keeps assistant conversations on current reels and isolates their messages', async () => {
    const history = await loadReelChatHistory(users[0]!, reelId)
    expect(history.messages).toEqual([])
    await prisma.agentConversationMessage.create({ data: { conversationId: history.conversationId, role: 'user', content: 'Review fixture message' } })
    const loaded = await loadReelChatHistory(users[0]!, reelId)
    expect(loaded.messages.map(message => message.content)).toEqual(['Review fixture message'])
    await expect(loadReelChatHistory(users[1]!, reelId)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    await expect(sendChatMessage(users[1]!, { conversationId: history.conversationId, message: 'Not mine' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
  it('sends concurrent requests as one batch without duplicating notes', async () => {
    notes = (await Promise.all([1,2].map(timeSeconds => createNote(users[0]!, { takeId, timeSeconds, text: `Note ${timeSeconds}` })))).map(note => note.id)
    const results = await Promise.all([queueReviewBatch(users[0]!, takeId), queueReviewBatch(users[0]!, takeId)])
    expect(results.filter(Boolean)).toHaveLength(1)
    batchId = results.find(Boolean)!.id
    expect(await prisma.check.count({ where: { reviewBatchId: batchId, status: 'sent' } })).toBe(2)
    expect(await prisma.reviewBatch.count({ where: { projectId } })).toBe(1)
  })
  it('allows only an assigned provider to acknowledge the batch', async () => {
    await expect(getReviewBatch(users[0]!, batchId, wrongKindId)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(getReviewBatch(users[0]!, batchId, null)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    const batch = await getReviewBatch(users[0]!, batchId, tokenId)
    expect(batch.status).toBe('working')
    expect(batch.notes).toHaveLength(2)
  })
  it('keeps the batch working after a render until every note has a reply', async () => {
    expect((await updateReviewBatch(users[0]!, { batchId, resultTakeId: renderId })).status).toBe('working')
    await recordCheckReply(users[0]!, { reelId, checkId: notes[0]!, reply: 'Fixed one' })
    expect((await prisma.reviewBatch.findUniqueOrThrow({ where: { id: batchId } })).status).toBe('working')
    await recordCheckReply(users[0]!, { reelId, checkId: notes[1]!, reply: 'Fixed two' })
    expect((await prisma.reviewBatch.findUniqueOrThrow({ where: { id: batchId } })).status).toBe('delivered')
  })
  it('updates replies idempotently and prevents replacing the delivered render', async () => {
    await recordCheckReply(users[0]!, { reelId, checkId: notes[0]!, reply: 'Updated reply' })
    expect(await prisma.check.count({ where: { reviewBatchId: batchId } })).toBe(2)
    expect((await prisma.check.findUniqueOrThrow({ where: { id: notes[0]! } })).reply).toBe('Updated reply')
    await expect(updateReviewBatch(users[0]!, { batchId, resultTakeId: takeId })).rejects.toMatchObject({ code: 'BAD_USER_INPUT' })
    await expect(updateReviewBatch(users[0]!, { batchId, checkId: notes[0]! })).rejects.toMatchObject({ code: 'BAD_USER_INPUT' })
  })
  it('creates only one follow-up for concurrent disputes', async () => {
    await Promise.all([disputeReply(users[0]!, notes[0]!, renderId), disputeReply(users[0]!, notes[0]!, renderId)])
    const followups = await prisma.check.findMany({ where: { parentCheckId: notes[0]! } })
    expect(followups).toHaveLength(1)
    expect(followups[0]!.takeId).toBe(renderId)
    expect(followups[0]!.status).toBe('open')
  })
  it('issues Claude tokens and binds single-use refresh tokens to the OAuth client', async () => {
    const code = randomUUID()
    const verifier = 'a'.repeat(43)
    await prisma.mcpOauthCode.create({ data: { id: hashSecret(code), userId: users[0]!, clientId: CLAUDE_OAUTH_CLIENT_ID, redirectUri: 'https://claude.ai/callback', codeChallenge: pkceChallenge(verifier), expiresAt: new Date(Date.now() + 60_000) } })
    const issued = await exchangeOauthToken({ grant_type: 'authorization_code', client_id: CLAUDE_OAUTH_CLIENT_ID, code, code_verifier: verifier, redirect_uri: 'https://claude.ai/callback' }, 'evie')
    expect(issued.ok).toBe(true)
    if (!issued.ok) throw new Error('Expected issued token')
    const access = await prisma.mcpToken.findUniqueOrThrow({ where: { secretHash: hashSecret(String(issued.body.access_token)) } })
    expect(access.kind).toBe('claude')
    expect(access.expiresAt!.getTime()).toBeGreaterThan(Date.now())
    const refresh = String(issued.body.refresh_token)
    expect(await exchangeOauthToken({ grant_type: 'refresh_token', refresh_token: refresh, client_id: 'evie' }, 'evie')).toMatchObject({ ok: false, error: 'invalid_grant' })
    expect(await exchangeOauthToken({ grant_type: 'refresh_token', refresh_token: refresh, client_id: CLAUDE_OAUTH_CLIENT_ID }, 'evie')).toMatchObject({ ok: true })
    expect(await exchangeOauthToken({ grant_type: 'refresh_token', refresh_token: refresh, client_id: CLAUDE_OAUTH_CLIENT_ID }, 'evie')).toMatchObject({ ok: false, error: 'invalid_grant' })
    await prisma.mcpOauthRefresh.deleteMany({ where: { userId: users[0]! } })
  })
  it('hides soft-deleted takes from review and rejects new notes on them', async () => {
    await deleteProjectTakes(users[0]!, projectId, [takeId])
    await expect(createNote(users[0]!, { takeId, timeSeconds: 0, text: 'Deleted' })).rejects.toMatchObject({ code: 'NOT_FOUND' })
    const review = await projectReview(users[0]!, projectId)
    expect(review.versions.some(version => version.id === takeId)).toBe(false)
  })
})
