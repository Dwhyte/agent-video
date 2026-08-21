import {
  createProjectForUser,
  listProjectsForUser,
  serializeProject,
} from '../../services/projects/projectService'
import {
  createProjectInputSchema,
} from '../../schemas/projects'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const projectsRouter = router({
  list: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => {
      const projects = await listProjectsForUser(ctx.userId)
      return projects.map((project) => serializeProject(project))
    }),
  ),

  create: protectedProcedure
    .input(createProjectInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        const project = await createProjectForUser(ctx.userId, input.name)
        return serializeProject(project)
      }),
    ),
})

export type ProjectsRouter = typeof projectsRouter
