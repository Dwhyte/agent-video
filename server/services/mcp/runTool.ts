import { notifyAgentActivity } from '../review/projectService'
import { recordAgentCall } from './agentCallService'
import { currentMcpActor } from './actor'
import type { McpActor } from './mcpIdentity'

export async function runMcpTool<T extends Record<string, unknown>>(
  tool: string,
  request: Record<string, unknown>,
  run: (actor: McpActor) => Promise<{
    result: T
    logResult?: Record<string, unknown>
    reelId?: string | null
    takeId?: string | null
  }>,
): Promise<T> {
  const actor = currentMcpActor()
  const outcome = await run(actor)

  await recordAgentCall({
    who: actor.tokenName,
    tool,
    request,
    result: outcome.logResult ?? outcome.result,
    reelId: outcome.reelId,
    takeId: outcome.takeId,
  })

  // Best effort: a failed broadcast must never fail the agent's tool call.
  await notifyAgentActivity(actor.userId, outcome.reelId, outcome.takeId).catch(() => undefined)

  return outcome.result
}

export function mcpError(message: string): never {
  throw createError({ statusCode: 400, statusMessage: message, message })
}
