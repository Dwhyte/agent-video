import {
  allocateUploadSlots,
  createUploadUrls,
  deleteUploadObjects,
  getUploadCapabilities,
  signUploadRequest,
  type PresignableUploadRequest,
} from '../../services/uploads/mediaUploadService'
import {
  allocateStorageKeysInputSchema,
  createPresignedUrlsInputSchema,
  discardUploadsInputSchema,
  signUploadRequestInputSchema,
} from '../../schemas/uploads'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, router } from '../trpc'

export const uploadsRouter = router({
  capabilities: protectedProcedure.query(() => getUploadCapabilities()),

  allocateStorageKeys: protectedProcedure
    .input(allocateStorageKeysInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () => allocateUploadSlots(input.files)),
    ),

  signRequest: protectedProcedure
    .input(signUploadRequestInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () =>
        signUploadRequest(
          input.request as PresignableUploadRequest,
          input.contentType,
        ),
      ),
    ),

  createPresignedUrls: protectedProcedure
    .input(createPresignedUrlsInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () => createUploadUrls(input.files)),
    ),

  discard: protectedProcedure
    .input(discardUploadsInputSchema)
    .mutation(({ input }) =>
      withTrpcError(async () => {
        await deleteUploadObjects(input.storageKeys)
        return { discarded: input.storageKeys.length }
      }),
    ),
})
