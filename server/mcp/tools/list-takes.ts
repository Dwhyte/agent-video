import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { getStudioOwnerUserId } from '../../lib/studioOwner'
import { listTakesBySlugs } from '../../services/studio/studioReelService'

export default defineMcpTool({
  name: 'list_takes',
  description: 'List uploaded takes (files) on a reel',
  inputSchema: {
    project: z.string().min(1).describe('Project slug'),
    reel: z.string().min(1).describe('Reel slug'),
  },
  handler: async ({ project, reel }) => {
    const userId = getStudioOwnerUserId()
    const takes = await listTakesBySlugs(userId, project, reel)

    return { project, reel, takes }
  },
})
