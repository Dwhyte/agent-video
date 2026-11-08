import { z } from 'zod'
import { protectedProcedure, router } from '../trpc'
import { withTrpcError } from '../mapServiceError'
import { createNote, editNote, deleteNote, disputeReply } from '../../services/review/reviewService'
import { projectReview, createReviewProject, setProjectAgent, renameProject, deleteProject, changeProjectReel, deleteProjectTakes, moveProjectTakes, trashReel } from '../../services/review/projectService'
import { sendProjectNotes, saveNotePreferences, saveWebhook } from '../../services/review/noteDeliveryService'
import { prisma } from '../../lib/prisma'
const id = z.string().min(1).max(128)
const text = z.string().trim().min(1).max(5000)
const takes = z.array(id).min(1).max(100)

export const reviewRouter = router({
  project: protectedProcedure.input(z.object({ projectId: id })).query(({ ctx, input }) => withTrpcError(() => projectReview(ctx.userId, input.projectId))),
  createProject: protectedProcedure.input(z.object({ name: z.string().trim().min(1).max(255), agentConnectionId: id.nullish() })).mutation(({ ctx, input }) => withTrpcError(() => createReviewProject(ctx.userId, input.name, input.agentConnectionId))),
  setAgent: protectedProcedure.input(z.object({ projectId: id, connectionId: id })).mutation(({ ctx, input }) => withTrpcError(() => setProjectAgent(ctx.userId, input.projectId, input.connectionId))),
  renameProject: protectedProcedure.input(z.object({ projectId: id, name: z.string().trim().min(1).max(255) })).mutation(({ ctx, input }) => withTrpcError(() => renameProject(ctx.userId, input.projectId, input.name))),
  deleteProject: protectedProcedure.input(z.object({ projectId: id })).mutation(({ ctx, input }) => withTrpcError(() => deleteProject(ctx.userId, input.projectId))),
  createNote: protectedProcedure.input(z.object({ takeId: id, timeSeconds: z.number().finite().nonnegative(), text })).mutation(({ ctx, input }) => withTrpcError(async () => {
    const note = await createNote(ctx.userId, input)
    const user = await prisma.user.findUniqueOrThrow({ where: { id: ctx.userId }, select: { noteSendMode: true } })
    // Notes never need an agent. Without one, an immediate-mode note waits in the first batch.
    const project = await prisma.project.findFirst({ where: { reels: { some: { takes: { some: { id: input.takeId } } } } }, select: { agentConnectionId: true } })
    if (user.noteSendMode === 'immediate' && project?.agentConnectionId) await sendProjectNotes(ctx.userId, input.takeId)
    return note
  })),
  editNote: protectedProcedure.input(z.object({ checkId: id, text })).mutation(({ ctx, input }) => withTrpcError(() => editNote(ctx.userId, input.checkId, input.text))),
  deleteNote: protectedProcedure.input(z.object({ checkId: id })).mutation(({ ctx, input }) => withTrpcError(() => deleteNote(ctx.userId, input.checkId))),
  sendNotes: protectedProcedure.input(z.object({ takeId: id })).mutation(({ ctx, input }) => withTrpcError(() => sendProjectNotes(ctx.userId, input.takeId))),
  dispute: protectedProcedure.input(z.object({ checkId: id, targetTakeId: id.optional() })).mutation(({ ctx, input }) => withTrpcError(() => disputeReply(ctx.userId, input.checkId, input.targetTakeId))),
  setPreferences: protectedProcedure.input(z.object({ mode: z.enum(['batch','immediate']) })).mutation(({ ctx, input }) => withTrpcError(() => saveNotePreferences(ctx.userId, input.mode))),
  saveWebhook: protectedProcedure.input(z.object({ url: z.string().url().max(2048), key: z.string().trim().min(1).max(4096) })).mutation(({ ctx, input }) => withTrpcError(() => saveWebhook(ctx.userId, input.url, input.key))),
  setCover: protectedProcedure.input(z.object({ projectId: id, takeId: id })).mutation(({ ctx, input }) => withTrpcError(() => changeProjectReel(ctx.userId, input.projectId, input.takeId, 'cover'))),
  setOriginal: protectedProcedure.input(z.object({ projectId: id, takeId: id })).mutation(({ ctx, input }) => withTrpcError(() => changeProjectReel(ctx.userId, input.projectId, input.takeId, 'original'))),
  deleteTakes: protectedProcedure.input(z.object({ projectId: id, takeIds: takes })).mutation(({ ctx, input }) => withTrpcError(() => deleteProjectTakes(ctx.userId, input.projectId, input.takeIds))),
  moveTakes: protectedProcedure.input(z.object({ projectId: id, targetProjectId: id, takeIds: takes })).mutation(({ ctx, input }) => withTrpcError(() => moveProjectTakes(ctx.userId, input.projectId, input.targetProjectId, input.takeIds))),
  trashReel: protectedProcedure.input(z.object({ reelId: id })).mutation(({ ctx, input }) => withTrpcError(() => trashReel(ctx.userId, input.reelId))),
  restoreReel: protectedProcedure.input(z.object({ reelId: id })).mutation(({ ctx, input }) => withTrpcError(() => trashReel(ctx.userId, input.reelId, true))),
})
