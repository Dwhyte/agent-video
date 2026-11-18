import {
  abortRawUpload,
  beginRawUpload,
  completeRawUpload,
  createLibraryReel,
  createProject,
  createReel,
  getDownloadUrl,
  getMediaUrl,
  getOriginalUrl,
  getTakePage,
  getProject,
  listProjects,
  listReels,
  presignRawUploadPartForTake,
  retryShadow,
} from '../../services/studio/studioReelService'
import type { PresignableUploadRequest } from '../../services/uploads/mediaUploadService'
import {
  beginRawUploadInputSchema,
  createLibraryReelInputSchema,
  createProjectInputSchema,
  createReelInputSchema,
  downloadInputSchema,
  getProjectInputSchema,
  listReelsInputSchema,
  presignRawUploadPartInputSchema,
  takeIdInputSchema,
} from '../../schemas/studio'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const studioRouter = router({
  listProjects: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => listProjects(ctx.userId)),
  ),

  getProject: protectedProcedure.input(getProjectInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => getProject(ctx.userId, input.projectId)),
  ),

  createProject: protectedProcedure
    .input(createProjectInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => createProject(ctx.userId, input)),
    ),

  createLibraryReel: protectedProcedure
    .input(createLibraryReelInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => createLibraryReel(ctx.userId, input)),
    ),

  listReels: protectedProcedure.input(listReelsInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () =>
      listReels(ctx.userId, input.projectSlug, input.keyword),
    ),
  ),

  createReel: protectedProcedure
    .input(createReelInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => createReel(ctx.userId, input)),
    ),

  beginRawUpload: protectedProcedure
    .input(beginRawUploadInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => beginRawUpload(ctx.userId, input)),
    ),

  presignRawUploadPart: protectedProcedure
    .input(presignRawUploadPartInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () =>
        presignRawUploadPartForTake(
          ctx.userId,
          input.takeId,
          input.request as PresignableUploadRequest,
          input.contentType,
        ),
      ),
    ),

  completeRawUpload: protectedProcedure
    .input(takeIdInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => completeRawUpload(ctx.userId, input.takeId)),
    ),

  abortRawUpload: protectedProcedure
    .input(takeIdInputSchema)
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => abortRawUpload(ctx.userId, input.takeId)),
    ),

  getMediaUrl: protectedProcedure.input(takeIdInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => getMediaUrl(ctx.userId, input.takeId)),
  ),

  getDownloadUrl: protectedProcedure.input(downloadInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => getDownloadUrl(ctx.userId, input.takeId, input.name)),
  ),

  getOriginalUrl: protectedProcedure.input(takeIdInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => getOriginalUrl(ctx.userId, input.takeId)),
  ),

  getTake: protectedProcedure.input(takeIdInputSchema).query(({ ctx, input }) =>
    withTrpcError(async () => getTakePage(ctx.userId, input.takeId)),
  ),

  retryShadow: protectedProcedure.input(takeIdInputSchema).mutation(({ ctx, input }) =>
    withTrpcError(async () => retryShadow(ctx.userId, input.takeId)),
  ),
})
