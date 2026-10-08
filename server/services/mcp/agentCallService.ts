import { prisma } from '../../lib/prisma'
import { sanitizeAgentCallPayload } from './agentCallLog'

export async function recordAgentCall(input: {
  who: string
  tool: string
  request: Record<string, unknown>
  result: Record<string, unknown>
  reelId?: string | null
  takeId?: string | null
}): Promise<void> {
  let reelId = input.reelId ?? null
  let takeId = input.takeId ?? null

  if (reelId) {
    const reel = await prisma.studioReel.findUnique({ where: { id: reelId }, select: { id: true } })

    if (!reel) {
      reelId = null
    }
  }

  if (takeId) {
    const take = await prisma.take.findUnique({ where: { id: takeId }, select: { id: true } })

    if (!take) {
      takeId = null
    }
  }

  await prisma.agentCall.create({
    data: {
      who: input.who,
      tool: input.tool,
      reelId,
      takeId,
      request: sanitizeAgentCallPayload(input.request),
      result: sanitizeAgentCallPayload(input.result),
      calledAt: new Date(),
    },
  })
}
