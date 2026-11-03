import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { ServiceError } from '../../lib/ServiceError'
import { listSprintReels } from '../../services/studio/studioReelService'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'list_reels',
  description: 'List this user\'s sprint reels. Call this when you need a reel_id and do not already have one. Does not return takes or file URLs — call list_takes next.',
  inputSchema: {},
  handler: async () => {
    try {
      return await runMcpTool('list_reels', {}, async (actor) => {
        const reels = await listSprintReels(actor.userId)

        return { result: { reels } }
      })
    } catch (error) {
      if (error instanceof ServiceError) {
        mcpError(error.message)
      }

      throw error
    }
  },
})
