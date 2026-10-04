import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { getStudioOwnerUserId } from '../../lib/studioOwner'
import { listReelsBySlugs } from '../../services/studio/studioReelService'

export default defineMcpTool({
  name: 'list_reels',
  description:
    'List reels in a project. Optional phase filter: brainer, build, plan, sales.',
  inputSchema: {
    project: z.string().min(1).describe('Project slug, e.g. inbox or october'),
    phase: z
      .enum(['brainer', 'build', 'plan', 'sales'])
      .optional()
      .describe('Comment keyword phase'),
  },
  handler: async ({ project, phase }) => {
    const userId = getStudioOwnerUserId()
    const reels = await listReelsBySlugs(userId, project, phase)

    return { project, reels }
  },
})
