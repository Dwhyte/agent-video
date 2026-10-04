import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { getStudioOwnerUserId } from '../../lib/studioOwner'
import { getOriginalUrlBySlugs } from '../../services/studio/studioReelService'

export default defineMcpTool({
  name: 'get_original_url',
  description:
    'Short-lived URL for the original file in R2. For editing agents only — not for chat ingestion.',
  inputSchema: {
    project: z.string().min(1),
    reel: z.string().min(1),
    takeId: z.string().min(1),
  },
  handler: async ({ project, reel, takeId }) => {
    const userId = getStudioOwnerUserId()
    const result = await getOriginalUrlBySlugs(userId, project, reel, takeId)

    return { project, reel, ...result }
  },
})
