import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { ServiceError } from '../../lib/ServiceError'
import { listTakesForReel } from '../../services/studio/studioReelService'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'list_takes',
  description: 'List takes on a reel. Returns take_id, filename, type, size, dimensions, and proxy_status. A ready video proxy is 540×960, not the source. No playable URL.',
  inputSchema: {
    reel_id: z.string().min(1).describe('Reel id from list_reels or a parsed handoff'),
  },
  handler: async ({ reel_id }) => {
    try {
      return await runMcpTool('list_takes', { reel_id }, async (actor) => {
        const result = await listTakesForReel(actor.userId, reel_id)

        return { result, reelId: reel_id }
      })
    } catch (error) {
      if (error instanceof ServiceError) {
        mcpError(error.message)
      }

      throw error
    }
  },
})
