import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { parseAgentvideoHandoff } from '../../services/mcp/agentTakeHandoff'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'parse_agentvideo_handoff',
  description: 'Read take_id and reel_id from an agentvideo-handoff v1 block the user pasted. Use the ids in that block only.',
  inputSchema: {
    text: z.string().min(10),
  },
  handler: async ({ text }) => {
    const handoff = parseAgentvideoHandoff(text)

    if (!handoff) {
      mcpError('That text is not an agentvideo-handoff v1 block.')
    }

    return runMcpTool('parse_agentvideo_handoff', { text: '[handoff]' }, async () => ({
      result: { handoff },
      reelId: handoff.reel_id,
      takeId: handoff.take_id,
    }))
  },
})
