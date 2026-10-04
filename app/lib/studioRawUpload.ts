import type { TrpcClient } from '~/lib/trpc'
import {
  UploadCancelledError,
  delay,
  entryContentType,
  runPool,
  shouldUseMultipartUpload,
  throwIfCancelled,
  uploadFileMultipartParallel,
  uploadFileSimple,
  type UploadSignRequest,
} from '~/lib/directUpload'
import { MULTIPART_THRESHOLD_BYTES } from '#shared/uploadLimits'

const FILE_UPLOAD_CONCURRENCY = 4
const FILE_START_STAGGER_MS = 90

export type StudioUploadFile = {
  id: string
  file: File
}

export type StudioUploadTarget = {
  projectSlug: string
  reelSlug: string
}

export type StudioUploadOptions = {
  trpc: TrpcClient
  target: StudioUploadTarget
  files: StudioUploadFile[]
  onFileProgress?: (fileId: string, percent: number) => void
  isCancelled?: () => boolean
}

type UploadCapabilities = Awaited<
  ReturnType<TrpcClient['uploads']['capabilities']['query']>
>

let activeStudioAbort: AbortController | null = null

export function cancelActiveStudioUpload(): void {
  activeStudioAbort?.abort()
  activeStudioAbort = null
}

function createStudioSignRequest(
  trpc: TrpcClient,
  takeId: string,
  contentTypeByKey: Map<string, string>,
): UploadSignRequest {
  return async (request) => {
    const contentType = contentTypeByKey.get(request.key)

    return trpc.studio.presignRawUploadPart.mutate({
      takeId,
      request: {
        method: request.method,
        key: request.key,
        uploadId: request.uploadId,
        partNumber: request.partNumber,
      },
      contentType,
    })
  }
}

export async function uploadStudioFiles(
  options: StudioUploadOptions,
): Promise<void> {
  const { trpc, files, target } = options

  if (files.length === 0) {
    throw new Error('No files selected.')
  }

  const needsCapabilities = files.some(
    (entry) => (entry.file.size ?? 0) > MULTIPART_THRESHOLD_BYTES,
  )
  const capabilities: UploadCapabilities = needsCapabilities
    ? await trpc.uploads.capabilities.query()
    : {
        directToR2: true,
        maxBytes: MULTIPART_THRESHOLD_BYTES,
        multipart: false,
        multipartThresholdBytes: MULTIPART_THRESHOLD_BYTES,
      }

  const abort = new AbortController()
  activeStudioAbort = abort
  const startedAt = Date.now()

  try {
    await runPool(
      files.length,
      FILE_UPLOAD_CONCURRENCY,
      async (index) => {
        const waitMs =
          index * FILE_START_STAGGER_MS - (Date.now() - startedAt)

        if (waitMs > 0) {
          await delay(waitMs, abort.signal)
        }

        throwIfCancelled(options.isCancelled, abort.signal)

        const entry = files[index]!
        const mimeType = entryContentType(entry.file)

        options.onFileProgress?.(entry.id, 0)

        let takeId: string | null = null

        try {
          const begun = await trpc.studio.beginRawUpload.mutate({
            projectSlug: target.projectSlug,
            reelSlug: target.reelSlug,
            filename: entry.file.name,
            mediaType: mimeType,
            sizeBytes: entry.file.size,
          })

          takeId = begun.takeId

          const contentTypeByKey = new Map<string, string>([
            [begun.storageKey, mimeType],
          ])
          const signRequest = createStudioSignRequest(
            trpc,
            begun.takeId,
            contentTypeByKey,
          )

          if (shouldUseMultipartUpload(entry.file, capabilities)) {
            await uploadFileMultipartParallel({
              file: entry.file,
              storageKey: begun.storageKey,
              contentType: mimeType,
              signRequest,
              signal: abort.signal,
              onProgress: (percent) =>
                options.onFileProgress?.(entry.id, percent),
            })
          } else {
            await uploadFileSimple({
              file: entry.file,
              storageKey: begun.storageKey,
              contentType: mimeType,
              signRequest,
              signal: abort.signal,
              onProgress: (percent) =>
                options.onFileProgress?.(entry.id, percent),
            })
          }

          throwIfCancelled(options.isCancelled, abort.signal)
          options.onFileProgress?.(entry.id, 100)

          await trpc.studio.completeRawUpload.mutate({ takeId: begun.takeId })
          takeId = null
        } catch (error) {
          if (takeId) {
            await trpc.studio.abortRawUpload
              .mutate({ takeId })
              .catch(() => undefined)
          }

          throw error
        }
      },
    )
  } catch (error) {
    const cancelled =
      abort.signal.aborted || options.isCancelled?.() === true
    abort.abort()

    if (cancelled || error instanceof UploadCancelledError) {
      throw new UploadCancelledError()
    }

    throw error
  } finally {
    if (activeStudioAbort === abort) {
      activeStudioAbort = null
    }
  }
}
