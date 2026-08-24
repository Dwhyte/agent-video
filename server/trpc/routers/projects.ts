import {
  createProjectForUser,
  deleteProjectIfUnused,
  getProjectForUser,
  listProjectsForUser,
  serializeProject,
} from '../../services/projects/projectService'
import {
  createProjectInputSchema,
  projectIdInputSchema,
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

  get: protectedProcedure.input(projectIdInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => {
      const project = await getProjectForUser(ctx.userId, input.projectId)
      return serializeProject(project)
    }),
  ),

  deleteIfUnused: protectedProcedure
    .input(projectIdInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () =>
        deleteProjectIfUnused(ctx.userId, input.projectId),
      ),
    ),
})

export type ProjectsRouter = typeof projectsRouter
