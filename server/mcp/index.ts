import { defineMcpHandler } from '@nuxtjs/mcp-toolkit/server'
import { MCP_INSTRUCTIONS } from '../services/mcp/instructions'
import { attachMcpActor } from '../services/mcp/actor'

export default defineMcpHandler({
  name: 'agentvideo',
  description: 'Evie reel uploads, shadows, and renders.',
  instructions: MCP_INSTRUCTIONS,
  middleware: async (event) => {
    await attachMcpActor(event)
  },
})
