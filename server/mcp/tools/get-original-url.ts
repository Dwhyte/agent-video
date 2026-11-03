import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { ServiceError } from '../../lib/ServiceError'
import { prisma } from '../../lib/prisma'
import { getOriginalUrl } from '../../services/studio/studioReelService'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'get_original_url',
  description: 'Short-lived URL for the full original upload, even when a proxy exists. Use this for a punch-in, grade, or publish-ready export. Do not use it just to preview. The URL expires; store take_id, not the URL.',
  inputSchema: {
    take_id: z.string().min(1).describe('Take id from list_takes or a parsed handoff'),
  },
  handler: async ({ take_id }) => {
    try {
      return await runMcpTool('get_original_url', { take_id }, async (actor) => {
        const result = await getOriginalUrl(actor.userId, take_id)
        const take = await prisma.take.findUnique({
          where: { id: take_id },
          select: { studioReelId: true },
        })

        return {
          result: { url: result.url, kind: 'original' as const },
          reelId: take?.studioReelId,
          takeId: take_id,
        }
      })
    } catch (error) {
      if (error instanceof ServiceError) {
        mcpError(error.message)
      }

      throw error
    }
  },
})
