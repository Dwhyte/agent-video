import type { McpActor } from '../services/mcp/mcpIdentity'
import { recordAgentCall } from '../services/mcp/agentCallService'
import { currentMcpActor } from './actor'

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

  return outcome.result
}

export function mcpError(message: string): never {
  throw createError({ statusCode: 400, statusMessage: message, message })
}
