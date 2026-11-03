import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { ServiceError } from '../../lib/ServiceError'
import { getMediaUrl } from '../../services/studio/studioReelService'
import { prisma } from '../../lib/prisma'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'get_media_url',
  description: 'Short-lived URL for review: the 540p proxy of a ready video, or the original when the take is an image (images have no proxy). Use this to watch, review, or rough-cut. For a punch-in, grade, or publish-ready file, call get_original_url instead. The URL expires; store take_id, not the URL.',
  inputSchema: {
    take_id: z.string().min(1).describe('Take id from list_takes or a parsed handoff'),
  },
  handler: async ({ take_id }) => {
    try {
      return await runMcpTool('get_media_url', { take_id }, async (actor) => {
        const result = await getMediaUrl(actor.userId, take_id)

        if (!result.url) {
          throw new ServiceError('FAILED_PRECONDITION', 'Media is not available yet for this take.')
        }

        const take = await prisma.take.findUnique({
          where: { id: take_id },
          select: { studioReelId: true },
        })

        return {
          result: { url: result.url, kind: result.kind },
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
