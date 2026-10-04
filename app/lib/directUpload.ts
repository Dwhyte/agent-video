import type { TrpcClient } from '~/lib/trpc'
import {
  MULTIPART_CHUNK_BYTES,
  MULTIPART_PART_CONCURRENCY,
  MULTIPART_THRESHOLD_BYTES,
} from '#shared/uploadLimits'

const FILE_UPLOAD_CONCURRENCY = 4
const FILE_START_STAGGER_MS = 90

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

export type AllocatedUploadSlot = DirectUploadResult

export type DirectUploadOptions = {
  trpc: TrpcClient
  files: DirectUploadFile[]
  slots?: AllocatedUploadSlot[]
  onFileQueued?: (fileId: string) => void
  onFileProgress?: UploadProgressHandler
  onFileUploaded?: (fileId: string, storageKey: string) => void
  isCancelled?: () => boolean
}

type UploadCapabilities = Awaited<
  ReturnType<TrpcClient['uploads']['capabilities']['query']>
>

export type UploadSignRequest = ReturnType<typeof createSignRequest>

type SignRequest = UploadSignRequest

let activeAbort: AbortController | null = null

export function cancelActiveDirectUpload(): void {
  activeAbort?.abort()
  activeAbort = null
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

export async function allocateDirectUploadSlots(
  trpc: TrpcClient,
  files: DirectUploadFile[],
): Promise<AllocatedUploadSlot[]> {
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

  return slots
}

export async function uploadFilesDirect(
  options: DirectUploadOptions,
): Promise<DirectUploadResult[]> {
  const { trpc, files } = options

  if (files.length === 0) {
    throw new Error('No files selected.')
  }

  const needsCapabilities = files.some(
    (entry) => (entry.file.size ?? 0) > MULTIPART_THRESHOLD_BYTES,
  )
  const capabilities = needsCapabilities
    ? await trpc.uploads.capabilities.query()
    : {
        directToR2: true,
        maxBytes: MULTIPART_THRESHOLD_BYTES,
        multipart: false,
        multipartThresholdBytes: MULTIPART_THRESHOLD_BYTES,
      }
  const slots = options.slots ?? await allocateDirectUploadSlots(trpc, files)

  const contentTypeByKey = new Map<string, string>()

  for (let index = 0; index < files.length; index += 1) {
    contentTypeByKey.set(
      slots[index]!.storageKey,
      entryContentType(files[index]!.file),
    )
  }

  const signRequest = createSignRequest(trpc, contentTypeByKey)
  const abort = new AbortController()
  activeAbort = abort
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
        const slot = slots[index]!
        const mimeType = contentTypeByKey.get(slot.storageKey)!

        options.onFileQueued?.(entry.id)
        options.onFileProgress?.(entry.id, 0)

        if (shouldUseMultipartUpload(entry.file, capabilities)) {
          await uploadFileMultipartParallel({
            file: entry.file,
            storageKey: slot.storageKey,
            contentType: mimeType,
            signRequest,
            signal: abort.signal,
            onProgress: (percent) => options.onFileProgress?.(entry.id, percent),
          })
        } else {
          await uploadFileSimple({
            file: entry.file,
            storageKey: slot.storageKey,
            contentType: mimeType,
            signRequest,
            signal: abort.signal,
            onProgress: (percent) => options.onFileProgress?.(entry.id, percent),
          })
        }

        throwIfCancelled(options.isCancelled, abort.signal)
        options.onFileProgress?.(entry.id, 100)
        options.onFileUploaded?.(entry.id, slot.storageKey)
      },
    )

    return files.map((_, index) => {
      const slot = slots[index]!

      return {
        storageKey: slot.storageKey,
        originalFilename: slot.originalFilename,
        mimeType: slot.mimeType,
        sizeBytes: slot.sizeBytes,
      }
    })
  } catch (error) {
    const cancelled =
      abort.signal.aborted || options.isCancelled?.() === true
    abort.abort()

    if (cancelled || error instanceof UploadCancelledError) {
      throw new UploadCancelledError()
    }

    throw error
  } finally {
    if (activeAbort === abort) {
      activeAbort = null
    }
  }
}

export function entryContentType(file: File): string {
  return file.type || guessContentType(file.name)
}

export function shouldUseMultipartUpload(
  file: { size?: number | null },
  capabilities: UploadCapabilities,
): boolean {
  if (!capabilities.multipart) {
    return false
  }

  return (file.size ?? 0) > capabilities.multipartThresholdBytes
    || (file.size ?? 0) > MULTIPART_THRESHOLD_BYTES
}

export function throwIfCancelled(
  isCancelled: (() => boolean) | undefined,
  signal: AbortSignal,
): void {
  if (signal.aborted || isCancelled?.()) {
    throw new UploadCancelledError()
  }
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

export async function uploadFileSimple(input: {
  file: File
  storageKey: string
  contentType: string
  signRequest: SignRequest
  signal: AbortSignal
  onProgress: (percent: number) => void
}): Promise<void> {
  const signed = await input.signRequest({
    method: 'PUT',
    key: input.storageKey,
  })

  throwIfCancelled(undefined, input.signal)

  await putObject({
    url: signed.url,
    body: input.file,
    contentType: input.contentType,
    signal: input.signal,
    onProgress: (loaded, total) => {
      const size = total > 0 ? total : input.file.size
      if (size <= 0) {
        return
      }

      input.onProgress(Math.min(99, Math.round((loaded / size) * 100)))
    },
  })
}

export function delay(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new UploadCancelledError())
      return
    }

    const timer = window.setTimeout(resolve, ms)
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer)
        reject(new UploadCancelledError())
      },
      { once: true },
    )
  })
}

export async function uploadFileMultipartParallel(input: {
  file: File
  storageKey: string
  contentType: string
  signRequest: SignRequest
  signal: AbortSignal
  onProgress: (percent: number) => void
}): Promise<void> {
  const { file, storageKey, contentType, signRequest, signal, onProgress } = input
  const chunkSize = MULTIPART_CHUNK_BYTES
  const partCount = Math.max(1, Math.ceil(file.size / chunkSize))
  const uploadedBytes = new Array<number>(partCount).fill(0)

  const emitProgress = () => {
    const loaded = uploadedBytes.reduce((sum, value) => sum + value, 0)
    onProgress(Math.min(99, Math.round((loaded / file.size) * 100)))
  }

  const create = await signRequest({ method: 'POST', key: storageKey })
  const createXml = await requestText({
    url: create.url,
    method: 'POST',
    contentType,
    signal,
  })
  const uploadId = parseUploadId(createXml)

  try {
    const parts: Array<{ PartNumber: number; ETag: string }> = []

    await runPool(partCount, MULTIPART_PART_CONCURRENCY, async (index) => {
      if (signal.aborted) {
        throw new UploadCancelledError()
      }

      const partNumber = index + 1
      const start = index * chunkSize
      const end = Math.min(start + chunkSize, file.size)
      const blob = file.slice(start, end)

      const signed = await signRequest({
        method: 'PUT',
        key: storageKey,
        uploadId,
        partNumber,
      })

      const etag = await putPart({
        url: signed.url,
        body: blob,
        signal,
        onProgress: (loaded) => {
          uploadedBytes[index] = loaded
          emitProgress()
        },
      })

      uploadedBytes[index] = blob.size
      emitProgress()
      parts.push({ PartNumber: partNumber, ETag: etag })
    })

    parts.sort((left, right) => left.PartNumber - right.PartNumber)

    const complete = await signRequest({
      method: 'POST',
      key: storageKey,
      uploadId,
    })

    await requestText({
      url: complete.url,
      method: 'POST',
      contentType: 'application/xml',
      body: buildCompleteMultipartXml(parts),
      signal,
    })
  } catch (error) {
    try {
      const abort = await signRequest({
        method: 'DELETE',
        key: storageKey,
        uploadId,
      })
      await requestText({ url: abort.url, method: 'DELETE', signal: undefined })
    } catch {
      // Best-effort abort of incomplete multipart.
    }

    throw error
  }
}

function parseUploadId(xml: string): string {
  const match = /<UploadId>([^<]+)<\/UploadId>/i.exec(xml)

  if (!match?.[1]) {
    throw new Error('Could not start multipart upload.')
  }

  return match[1]
}

function buildCompleteMultipartXml(
  parts: Array<{ PartNumber: number; ETag: string }>,
): string {
  const body = parts
    .map(
      (part) =>
        `<Part><PartNumber>${part.PartNumber}</PartNumber><ETag>${part.ETag}</ETag></Part>`,
    )
    .join('')

  return `<CompleteMultipartUpload>${body}</CompleteMultipartUpload>`
}

export async function runPool(
  count: number,
  concurrency: number,
  worker: (index: number) => Promise<void>,
): Promise<void> {
  let next = 0

  const runners = Array.from(
    { length: Math.min(concurrency, count) },
    async () => {
      while (next < count) {
        const index = next
        next += 1
        await worker(index)
      }
    },
  )

  await Promise.all(runners)
}

function putObject(input: {
  url: string
  body: Blob
  contentType?: string
  signal: AbortSignal
  onProgress: (loaded: number, total: number) => void
}): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', input.url)

    if (input.contentType) {
      xhr.setRequestHeader('Content-Type', input.contentType)
    }

    xhr.upload.onprogress = (event) => {
      const total =
        event.lengthComputable && event.total > 0
          ? event.total
          : input.body.size

      input.onProgress(event.loaded, total)
    }

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error('Upload failed.'))
        return
      }

      resolve()
    }

    xhr.onerror = () => reject(new Error('Upload failed.'))
    xhr.onabort = () => reject(new UploadCancelledError())

    input.signal.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(input.body)
  })
}

function putPart(input: {
  url: string
  body: Blob
  signal: AbortSignal
  onProgress: (loaded: number) => void
}): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('PUT', input.url)

    xhr.upload.onprogress = (event) => {
      input.onProgress(event.loaded)
    }

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error('Upload failed.'))
        return
      }

      const etag = xhr.getResponseHeader('ETag') ?? xhr.getResponseHeader('etag')

      if (!etag) {
        reject(new Error('Upload failed.'))
        return
      }

      resolve(etag)
    }

    xhr.onerror = () => reject(new Error('Upload failed.'))
    xhr.onabort = () => reject(new UploadCancelledError())

    input.signal.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(input.body)
  })
}

function requestText(input: {
  url: string
  method: 'POST' | 'DELETE'
  contentType?: string
  body?: string
  signal?: AbortSignal
}): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(input.method, input.url)

    if (input.contentType) {
      xhr.setRequestHeader('Content-Type', input.contentType)
    }

    xhr.onload = () => {
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error('Upload failed.'))
        return
      }

      resolve(xhr.responseText)
    }

    xhr.onerror = () => reject(new Error('Upload failed.'))
    xhr.onabort = () => reject(new UploadCancelledError())

    input.signal?.addEventListener('abort', () => xhr.abort(), { once: true })
    xhr.send(input.body)
  })
}
