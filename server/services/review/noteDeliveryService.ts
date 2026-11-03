import { isIP } from 'node:net'
import { publicIpv4, postNotesWebhook } from './webhookRequest'
import { prisma } from '../../lib/prisma'
import { ServiceError } from '../../lib/ServiceError'
import { queueReviewBatch, notifyReview } from './reviewService'

export function webhookUrlIsAllowed(value: string): boolean {
  if (value.length > 2048) return false
  let url: URL
  try { url = new URL(value) } catch { return false }
  const host = url.hostname.toLowerCase()
  if (url.username || url.password || url.hash || host.endsWith('.local') || host.endsWith('.internal')) return false
  if (url.protocol === 'http:') return process.env.NODE_ENV !== 'production' && ['localhost','127.0.0.1'].includes(host)
  if (url.protocol !== 'https:' || ['localhost','[::1]'].includes(host)) return false
  if (isIP(host)) return publicIpv4(host)

  return !host.includes(':') && host.includes('.')
}

export async function saveNotePreferences(userId: string, mode: 'batch' | 'immediate') {
  const user = await prisma.user.update({ where: { id: userId }, data: { noteSendMode: mode }, select: { noteSendMode: true } })
  return user
}

export async function saveWebhook(userId: string, url: string, key: string) {
  if (!webhookUrlIsAllowed(url) || !key.trim()) throw new ServiceError('BAD_USER_INPUT', 'Enter an allowed webhook URL and key.')
  await prisma.user.update({ where: { id: userId }, data: { grokWebhookUrl: url, grokWebhookKey: key.trim() } })
  return { configured: true }
}

export async function sendProjectNotes(userId: string, takeId: string) {
  const batch = await queueReviewBatch(userId, takeId)
  if (!batch || batch.deliveryMode === 'mcp') return batch
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } })
  const [take, notes] = await Promise.all([
    prisma.take.findUniqueOrThrow({ where: { id: batch.sourceTakeId } }),
    prisma.check.findMany({ where: { reviewBatchId: batch.id, userId }, orderBy: { timeSeconds: 'asc' } }),
  ])
  let error: string | null = null
  try {
    if (!user.grokWebhookUrl || !user.grokWebhookKey || !webhookUrlIsAllowed(user.grokWebhookUrl)) throw new Error('Configure the Grok Bot webhook URL and key before automatic delivery.')
    const payload = notes.map(note => ({ check_id: note.id, time_seconds: note.timeSeconds, text: note.body }))
    const status = await postNotesWebhook(new URL(user.grokWebhookUrl), user.grokWebhookKey, batch.id, JSON.stringify({ review_batch_id: batch.id, reel_id: take.reelId, take_id: take.id, notes: payload, ...payload[0] }))
    if (status < 200 || status >= 300) error = `The webhook returned ${status}.`

  } catch { error = 'The webhook did not respond. Check its URL and key, then retry.' }
  await prisma.reviewBatch.updateMany({ where: { id: batch.id, status: 'sending' }, data: { status: error ? 'failed' : 'working' } })
  await notifyReview(userId, batch.projectId)
  if (error) throw new ServiceError('FAILED_PRECONDITION', error)
  return prisma.reviewBatch.findUniqueOrThrow({ where: { id: batch.id } })
}
