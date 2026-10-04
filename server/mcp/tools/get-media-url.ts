import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { getStudioOwnerUserId } from '../../lib/studioOwner'
import { getMediaUrlBySlugs } from '../../services/studio/studioReelService'

export default defineMcpTool({
  name: 'get_media_url',
  description:
    'Short-lived URL for the shadow MP4 when ready, or the original for skipped non-video files. Chat agents should use this, not get_original_url.',
  inputSchema: {
    project: z.string().min(1),
    reel: z.string().min(1),
    takeId: z.string().min(1),
  },
  handler: async ({ project, reel, takeId }) => {
    const userId = getStudioOwnerUserId()
    const result = await getMediaUrlBySlugs(userId, project, reel, takeId)

    return { project, reel, takeId, ...result }
  },
})
