import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { getStudioOwnerUserId } from '../../lib/studioOwner'
import { listProjects } from '../../services/studio/studioReelService'

export default defineMcpTool({
  name: 'list_projects',
  description: 'List studio projects (directories) for the configured owner',
  inputSchema: {},
  handler: async () => {
    const userId = getStudioOwnerUserId()
    const projects = await listProjects(userId)

    return {
      projects: projects.map((project) => ({
        id: project.id,
        slug: project.slug,
        name: project.name,
        updatedAt: project.updatedAt.toISOString(),
      })),
    }
  },
})
