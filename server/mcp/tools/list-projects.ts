import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { listProjects } from '../../services/studio/studioReelService'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'
import { ServiceError } from '../../lib/ServiceError'

export default defineMcpTool({
  name: 'list_projects',
  description: 'List this user\'s studio projects. Prefer list_reels when you need a reel_id.',
  inputSchema: {},
  handler: async () => {
    try {
      return await runMcpTool('list_projects', {}, async (actor) => {
        const projects = await listProjects(actor.userId)

        return {
          result: {
            projects: projects.map((project) => ({
              id: project.id,
              slug: project.slug,
              name: project.name,
            })),
          },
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
