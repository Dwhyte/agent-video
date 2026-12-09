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
/** How long the confirm call gets before it's tried once more. */
const COMPLETE_TIMEOUT_MS = 20_000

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
  onFileComplete?: (fileId: string, takeId: string) => void
  /** Every byte is up; the server is being told the file is there. */
  onFileFinishing?: (fileId: string) => void
  onFileFailed?: (fileId: string) => void
  isFileCancelled?: (fileId: string) => boolean
  isCancelled?: () => boolean
}

type UploadCapabilities = Awaited<
  ReturnType<TrpcClient['uploads']['capabilities']['query']>
>

let activeStudioAbort: AbortController | null = null
const fileAborts = new Map<string, AbortController>()

export function abortStudioUploadFile(fileId: string): void {
  fileAborts.get(fileId)?.abort()
}

export function cancelActiveStudioUpload(): void {
  activeStudioAbort?.abort()

  for (const controller of fileAborts.values()) {
    controller.abort()
  }

  activeStudioAbort = null
}

class CompleteTimeoutError extends Error {}

/** The server already confirmed this take: an earlier attempt landed after we stopped waiting. */
function alreadyConfirmed(error: unknown): boolean {
  const data = (error as { data?: { code?: string } } | null)?.data
  const message = error instanceof Error ? error.message : ''
  return data?.code === 'PRECONDITION_FAILED' && message.includes('not waiting for upload completion')
}

async function completeOnce(
  trpc: TrpcClient,
  takeId: string,
  signal: AbortSignal,
): Promise<void> {
  const attempt = new AbortController()
  const onAbort = (): void => attempt.abort()
  signal.addEventListener('abort', onAbort, { once: true })
  let timedOut = false
  const timer = window.setTimeout(() => {
    timedOut = true
    attempt.abort()
  }, COMPLETE_TIMEOUT_MS)

  try {
    await trpc.studio.completeRawUpload.mutate({ takeId }, { signal: attempt.signal })
  } catch (error) {
    throw timedOut ? new CompleteTimeoutError() : error
  } finally {
    window.clearTimeout(timer)
    signal.removeEventListener('abort', onAbort)
  }
}

/**
 * Tell the server the bytes are up. A hung or dropped confirm is tried once more; if the first one
 * did land in the meantime, the second sees the take already confirmed and that counts as done.
 */
async function completeWithRetry(
  trpc: TrpcClient,
  takeId: string,
  signal: AbortSignal,
): Promise<void> {
  try {
    await completeOnce(trpc, takeId, signal)
  } catch {
    if (signal.aborted) {
      throw new UploadCancelledError()
    }

    try {
      await completeOnce(trpc, takeId, signal)
    } catch (second) {
      if (alreadyConfirmed(second)) {
        return
      }

      throw second
    }
  }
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

        if (options.isFileCancelled?.(entry.id)) {
          return
        }

        const mimeType = entryContentType(entry.file)
        const fileAbort = new AbortController()
        fileAborts.set(entry.id, fileAbort)
        const onParentAbort = (): void => {
          fileAbort.abort()
        }
        abort.signal.addEventListener("abort", onParentAbort, { once: true })

        options.onFileProgress?.(entry.id, 0)

        let takeId: string | null = null

        const fileIsCancelled = (): boolean =>
          options.isFileCancelled?.(entry.id) === true ||
          options.isCancelled?.() === true

        try {
          throwIfCancelled(fileIsCancelled, fileAbort.signal)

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
              signal: fileAbort.signal,
              onProgress: (percent) => {
                if (!fileIsCancelled()) {
                  options.onFileProgress?.(entry.id, percent)
                }
              },
            })
          } else {
            await uploadFileSimple({
              file: entry.file,
              storageKey: begun.storageKey,
              contentType: mimeType,
              signRequest,
              signal: fileAbort.signal,
              onProgress: (percent) => {
                if (!fileIsCancelled()) {
                  options.onFileProgress?.(entry.id, percent)
                }
              },
            })
          }

          throwIfCancelled(fileIsCancelled, fileAbort.signal)
          options.onFileFinishing?.(entry.id)
          await completeWithRetry(trpc, begun.takeId, fileAbort.signal)
          takeId = null
          options.onFileComplete?.(entry.id, begun.takeId)
        } catch (error) {
          if (takeId) {
            await trpc.studio.abortRawUpload
              .mutate({ takeId })
              .catch(() => undefined)
          }

          const abandoned =
            abort.signal.aborted || options.isCancelled?.() === true

          if (abandoned) {
            throw new UploadCancelledError()
          }

          if (
            options.isFileCancelled?.(entry.id) ||
            error instanceof UploadCancelledError
          ) {
            return
          }

          options.onFileFailed?.(entry.id)
        } finally {
          abort.signal.removeEventListener("abort", onParentAbort)
          fileAborts.delete(entry.id)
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
