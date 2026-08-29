import Uppy from '@uppy/core'
import AwsS3 from '@uppy/aws-s3'
import type { TrpcClient } from '~/lib/trpc'
import { MULTIPART_THRESHOLD_BYTES } from '#shared/uploadLimits'

export class UploadCancelledError extends Error {
  constructor(message = 'Upload cancelled.') {
    super(message)
    this.name = 'UploadCancelledError'
  }
}

export type UploadProgressHandler = (fileId: string, percent: number) => void

export type DirectUploadFile = {
  id: string
  file: File
}

export type DirectUploadResult = {
  storageKey: string
  originalFilename: string
  mimeType: string
  sizeBytes: number
}

export type DirectUploadOptions = {
  trpc: TrpcClient
  files: DirectUploadFile[]
  onFileQueued?: (fileId: string) => void
  onFileProgress?: UploadProgressHandler
  onFileUploaded?: (fileId: string, storageKey: string) => void
  isCancelled?: () => boolean
}

type UploadCapabilities = Awaited<
  ReturnType<TrpcClient['uploads']['capabilities']['query']>
>

let activeUppy: Uppy | null = null

export function cancelActiveDirectUpload(): void {
  activeUppy?.cancelAll()
  activeUppy = null
}

export function guessContentType(filename: string): string {
  const extension = filename.split('.').pop()?.toLowerCase() ?? ''

  switch (extension) {
    case 'mov':
      return 'video/quicktime'
    case 'mp4':
      return 'video/mp4'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'png':
      return 'image/png'
    default:
      return 'application/octet-stream'
  }
}

export async function uploadFilesDirect(
  options: DirectUploadOptions,
): Promise<DirectUploadResult[]> {
  const { trpc, files } = options

  if (files.length === 0) {
    throw new Error('No files selected.')
  }

  const capabilities = await trpc.uploads.capabilities.query()
  const slots = await trpc.uploads.allocateStorageKeys.mutate({
    files: files.map((entry) => ({
      filename: entry.file.name,
      contentType: entry.file.type || guessContentType(entry.file.name),
      size: entry.file.size,
    })),
  })

  if (slots.length !== files.length) {
    throw new Error('Upload slots did not match selected files.')
  }

  const contentTypeByKey = new Map<string, string>()

  for (let index = 0; index < files.length; index += 1) {
    const slot = slots[index]!
    contentTypeByKey.set(
      slot.storageKey,
      entryContentType(files[index]!.file),
    )
  }

  const uppy = new Uppy({
    autoProceed: false,
    restrictions: {
      maxNumberOfFiles: files.length,
    },
  })

  activeUppy = uppy

  const signRequest = createSignRequest(trpc, contentTypeByKey)

  uppy.use(AwsS3, {
    shouldUseMultipart: (file) =>
      shouldUseMultipartUpload(file, capabilities),
    limit: 3,
    generateObjectKey: (file) => String(file.meta.storageKey ?? file.name),
    signRequest,
  })

  const slotByClientId = new Map<string, (typeof slots)[number]>()

  for (let index = 0; index < files.length; index += 1) {
    const entry = files[index]!
    const slot = slots[index]!
    const mimeType = contentTypeByKey.get(slot.storageKey)!

    uppy.addFile({
      name: entry.file.name,
      type: mimeType,
      data: entry.file,
      meta: {
        storageKey: slot.storageKey,
        contentType: mimeType,
        clientFileId: entry.id,
      },
    })
  }

  uppy.getFiles().forEach((file) => {
    const clientId = String(file.meta.clientFileId ?? '')
    const slot = slots.find((candidate) => candidate.storageKey === file.meta.storageKey)

    if (slot) {
      slotByClientId.set(file.id, slot)
    }

    if (clientId) {
      options.onFileQueued?.(clientId)
    }
  })

  uppy.on('upload-progress', (file, progress) => {
    if (!file) {
      return
    }

    const clientId = String(file.meta.clientFileId ?? '')

    if (!clientId || !progress.bytesTotal) {
      return
    }

    const percent = Math.round((progress.bytesUploaded / progress.bytesTotal) * 100)
    options.onFileProgress?.(clientId, percent)
  })

  uppy.on('upload-success', (file) => {
    if (!file) {
      return
    }

    const clientId = String(file.meta.clientFileId ?? '')
    const slot = slotByClientId.get(file.id)

    if (clientId && slot) {
      options.onFileProgress?.(clientId, 100)
      options.onFileUploaded?.(clientId, slot.storageKey)
    }
  })

  try {
    const result = await uppy.upload()

    if (options.isCancelled?.()) {
      throw new UploadCancelledError()
    }

    const failed = result?.failed ?? []

    if (failed.length > 0) {
      const firstError = failed[0]?.error
      const message =
        firstError && typeof firstError === 'object' && 'message' in firstError
          ? String((firstError as Error).message)
          : 'Upload failed.'

      throw new Error(message || 'Upload failed.')
    }

    return files.map((entry, index) => {
      const slot = slots[index]!

      return {
        storageKey: slot.storageKey,
        originalFilename: slot.originalFilename,
        mimeType: slot.mimeType,
        sizeBytes: slot.sizeBytes,
      }
    })
  } finally {
    uppy.destroy()
    activeUppy = null
  }
}

function entryContentType(file: File): string {
  return file.type || guessContentType(file.name)
}

function shouldUseMultipartUpload(
  file: { size?: number | null },
  capabilities: UploadCapabilities,
): boolean {
  if (!capabilities.multipart) {
    return false
  }

  return (file.size ?? 0) > capabilities.multipartThresholdBytes
    || (file.size ?? 0) > MULTIPART_THRESHOLD_BYTES
}

function createSignRequest(
  trpc: TrpcClient,
  contentTypeByKey: Map<string, string>,
) {
  return async (request: {
    method: 'PUT' | 'POST' | 'GET' | 'DELETE'
    key: string
    uploadId?: string
    partNumber?: number
  }) => {
    const contentType = contentTypeByKey.get(request.key)

    return trpc.uploads.signRequest.mutate({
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
