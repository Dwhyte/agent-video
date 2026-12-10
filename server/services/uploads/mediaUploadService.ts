import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  ListPartsCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
} from '@aws-sdk/client-s3'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import {
  MAX_UPLOAD_BYTES,
  MULTIPART_THRESHOLD_BYTES,
} from '../../../shared/uploadLimits'
import { ServiceError } from '../../lib/ServiceError'

export type PresignableUploadRequest =
  | { method: 'PUT'; key: string; uploadId?: never; partNumber?: never }
  | { method: 'PUT'; key: string; uploadId: string; partNumber: number }
  | { method: 'POST'; key: string; uploadId?: never }
  | { method: 'POST'; key: string; uploadId: string }
  | { method: 'GET'; key: string; uploadId: string }
  | { method: 'DELETE'; key: string; uploadId?: string }

export type PresignFileInput = {
  filename: string
  contentType: string
  size: number
}

export type UploadSlot = {
  storageKey: string
  originalFilename: string
  mimeType: string
  sizeBytes: number
}

export type LegacyUploadSlot = UploadSlot & {
  method: 'PUT'
  url: string
  headers: Record<string, string>
}

export type UploadCapabilities = {
  directToR2: boolean
  maxBytes: number
  multipart: boolean
  multipartThresholdBytes: number
}

const PRESIGN_EXPIRY_SECONDS = 600

// Route-reachable: no node:fs here, so the Cloudflare Worker build stays clean. Local-disk
// fallbacks load ./localUploadStorage lazily; file-path uploads for Trigger live in ./fileUpload.
function loadLocalUploadStorage() {
  return import('./localUploadStorage')
}

function extensionFromFilename(filename: string): string {
  const match = /\.([a-z0-9]+)$/i.exec(filename)

  return match?.[1]?.toLowerCase() ?? 'bin'
}

function getR2Config() {
  return {
    accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
    secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
    bucket: process.env.R2_BUCKET ?? '',
    endpoint:
      process.env.R2_ENDPOINT
      ?? (process.env.R2_ACCOUNT_ID
        ? `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
        : ''),
    publicUrl: process.env.R2_PUBLIC_URL ?? process.env.R2_PUBLIC_BASE_URL ?? '',
  }
}

export function isR2Configured(): boolean {
  if (process.env.UPLOAD_STORAGE === 'local') {
    return false
  }

  const config = getR2Config()

  return Boolean(
    config.accessKeyId
    && config.secretAccessKey
    && config.bucket
    && config.endpoint,
  )
}

// Names only, never values, so the message is safe to show in the browser.
function missingR2ConfigMessage(): string {
  if (process.env.UPLOAD_STORAGE === 'local') {
    return 'Multipart upload requires R2, but UPLOAD_STORAGE=local is set.'
  }

  const config = getR2Config()
  const missing = [
    !config.accessKeyId && 'R2_ACCESS_KEY_ID',
    !config.secretAccessKey && 'R2_SECRET_ACCESS_KEY',
    !config.bucket && 'R2_BUCKET',
    !config.endpoint && 'R2_ENDPOINT (or R2_ACCOUNT_ID)',
  ].filter(Boolean)

  return `Multipart upload requires R2. Missing server variables: ${missing.join(', ')}.`
}

export function r2Bucket(): string {
  return getR2Config().bucket
}

export function getS3Client(): S3Client {
  const config = getR2Config()

  return new S3Client({
    region: 'auto',
    endpoint: config.endpoint,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  })
}

export function getUploadCapabilities(): UploadCapabilities {
  return {
    directToR2: isR2Configured(),
    maxBytes: MAX_UPLOAD_BYTES,
    multipart: isR2Configured(),
    multipartThresholdBytes: MULTIPART_THRESHOLD_BYTES,
  }
}

export function generateStorageKey(filename: string, prefix = 'uploads'): string {
  return `${prefix}/${crypto.randomUUID()}.${extensionFromFilename(filename)}`
}

function localDirectPutUrl(storageKey: string): string {
  const params = new URLSearchParams({ storageKey })

  return `/api/uploads/direct?${params.toString()}`
}

export function allocateUploadSlots(files: PresignFileInput[]): UploadSlot[] {
  return files.map((file) => {
    const storageKey = generateStorageKey(file.filename)

    return {
      storageKey,
      originalFilename: file.filename,
      mimeType: file.contentType,
      sizeBytes: file.size,
    }
  })
}

export async function signUploadRequest(
  request: PresignableUploadRequest,
  contentType?: string,
): Promise<{ url: string }> {
  if (!isSafeUploadStorageKey(request.key)) {
    throw new Error('Invalid storage key.')
  }

  if (!isR2Configured()) {
    if (request.method === 'PUT' && !request.uploadId) {
      return { url: localDirectPutUrl(request.key) }
    }

    throw new ServiceError('FAILED_PRECONDITION', missingR2ConfigMessage())
  }

  const client = getS3Client()
  const bucket = getR2Config().bucket

  if (request.method === 'PUT' && !request.uploadId) {
    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: request.key,
      ContentType: contentType ?? 'application/octet-stream',
    })

    return {
      url: await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      }),
    }
  }

  if (request.method === 'PUT' && request.uploadId && request.partNumber) {
    const command = new UploadPartCommand({
      Bucket: bucket,
      Key: request.key,
      UploadId: request.uploadId,
      PartNumber: request.partNumber,
    })

    return {
      url: await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      }),
    }
  }

  if (request.method === 'POST' && !request.uploadId) {
    const command = new CreateMultipartUploadCommand({
      Bucket: bucket,
      Key: request.key,
      ContentType: contentType ?? 'application/octet-stream',
    })

    return {
      url: await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      }),
    }
  }

  if (request.method === 'POST' && request.uploadId) {
    const command = new CompleteMultipartUploadCommand({
      Bucket: bucket,
      Key: request.key,
      UploadId: request.uploadId,
    })

    return {
      url: await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      }),
    }
  }

  if (request.method === 'GET' && request.uploadId) {
    const command = new ListPartsCommand({
      Bucket: bucket,
      Key: request.key,
      UploadId: request.uploadId,
    })

    return {
      url: await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      }),
    }
  }

  if (request.method === 'DELETE') {
    if (request.uploadId) {
      const command = new AbortMultipartUploadCommand({
        Bucket: bucket,
        Key: request.key,
        UploadId: request.uploadId,
      })

      return {
        url: await getSignedUrl(client, command, {
          expiresIn: PRESIGN_EXPIRY_SECONDS,
        }),
      }
    }

    const command = new DeleteObjectCommand({
      Bucket: bucket,
      Key: request.key,
    })

    return {
      url: await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      }),
    }
  }

  throw new Error('Unsupported upload sign request.')
}

export async function createUploadUrls(
  files: PresignFileInput[],
): Promise<LegacyUploadSlot[]> {
  const slots = allocateUploadSlots(files)

  if (!isR2Configured()) {
    return slots.map((slot) => ({
      method: 'PUT',
      url: localDirectPutUrl(slot.storageKey),
      headers: { 'Content-Type': slot.mimeType },
      ...slot,
    }))
  }

  const client = getS3Client()
  const bucket = getR2Config().bucket

  return Promise.all(
    slots.map(async (slot) => {
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: slot.storageKey,
        ContentType: slot.mimeType,
      })

      const url = await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      })

      return {
        method: 'PUT' as const,
        url,
        headers: { 'Content-Type': slot.mimeType },
        ...slot,
      }
    }),
  )
}

export async function storeUploadBuffer(
  storageKey: string,
  buffer: Buffer,
  contentType: string,
): Promise<void> {
  if (isR2Configured()) {
    const client = getS3Client()
    const bucket = getR2Config().bucket

    await client.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        Body: buffer,
        ContentType: contentType,
      }),
    )

    return
  }

  await (await loadLocalUploadStorage()).storeDirectUpload(storageKey, buffer)
}

const DEFAULT_READ_URL_EXPIRY_SECONDS = 3600

export async function signObjectGetUrl(
  storageKey: string,
  expiresIn = DEFAULT_READ_URL_EXPIRY_SECONDS,
): Promise<string> {
  if (storageKey.startsWith('http://') || storageKey.startsWith('https://')) {
    return storageKey
  }

  const publicBase = getR2Config().publicUrl.replace(/\/$/, '')

  if (publicBase && !publicBase.includes('.r2.cloudflarestorage.com')) {
    return `${publicBase}/${storageKey}`
  }

  if (isR2Configured()) {
    const client = getS3Client()
    const command = new GetObjectCommand({
      Bucket: getR2Config().bucket,
      Key: storageKey,
    })

    return getSignedUrl(client, command, { expiresIn })
  }

  return `/api/media/${storageKey}`
}

/** "Test Edits V2.mp4" → safe for a Content-Disposition header, with an RFC 5987 UTF-8 copy. */
export function attachmentDisposition(filename: string): string {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_')

  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`
}

/**
 * A short-lived URL that downloads the object as a file instead of opening it in the browser.
 * Always signed (even with a public bucket domain) so the attachment header can ride along.
 */
export async function signObjectDownloadUrl(
  storageKey: string,
  filename: string,
  expiresIn = 300,
): Promise<string> {
  if (storageKey.startsWith('http://') || storageKey.startsWith('https://')) {
    return storageKey
  }

  if (isR2Configured()) {
    const command = new GetObjectCommand({
      Bucket: getR2Config().bucket,
      Key: storageKey,
      ResponseContentDisposition: attachmentDisposition(filename),
    })

    return getSignedUrl(getS3Client(), command, { expiresIn })
  }

  return `/api/media/${storageKey}?download=${encodeURIComponent(filename)}`
}

export async function resolveMediaReadUrl(storageKey: string): Promise<string> {
  return signObjectGetUrl(storageKey, DEFAULT_READ_URL_EXPIRY_SECONDS)
}

export async function createMultipartUpload(storageKey: string, contentType: string): Promise<string> {
  if (!isR2Configured()) {
    return `local-${crypto.randomUUID()}`
  }

  const result = await getS3Client().send(
    new CreateMultipartUploadCommand({
      Bucket: getR2Config().bucket,
      Key: storageKey,
      ContentType: contentType,
    }),
  )

  if (!result.UploadId) {
    throw new Error('Multipart upload did not return an id.')
  }

  return result.UploadId
}

export async function completeMultipartUpload(
  storageKey: string,
  uploadId: string,
  parts: Array<{ ETag: string; PartNumber: number }>,
): Promise<void> {
  if (!isR2Configured()) {
    return
  }

  await getS3Client().send(
    new CompleteMultipartUploadCommand({
      Bucket: getR2Config().bucket,
      Key: storageKey,
      UploadId: uploadId,
      MultipartUpload: {
        Parts: parts,
      },
    }),
  )
}

export async function uploadObjectExists(storageKey: string): Promise<boolean> {
  if (isR2Configured()) {
    try {
      await getS3Client().send(
        new HeadObjectCommand({
          Bucket: getR2Config().bucket,
          Key: storageKey,
        }),
      )

      return true
    } catch {
      return false
    }
  }

  return (await loadLocalUploadStorage()).localUploadExists(storageKey)
}

export async function readUploadBuffer(storageKey: string): Promise<Buffer> {
  if (isR2Configured()) {
    const client = getS3Client()
    const response = await client.send(
      new GetObjectCommand({
        Bucket: getR2Config().bucket,
        Key: storageKey,
      }),
    )

    if (!response.Body) {
      throw new Error(`Upload object not found: ${storageKey}`)
    }

    return Buffer.from(await response.Body.transformToByteArray())
  }

  return (await loadLocalUploadStorage()).readLocalUpload(storageKey)
}

const UPLOAD_KEY_PATTERN = /^uploads\/[a-zA-Z0-9._-]+$/
const STUDIO_UPLOAD_KEY_PATTERN =
  /^projects\/[a-z0-9-]+\/reels\/[a-z0-9-]+\/(raw|proxy)\/[a-zA-Z0-9._-]+$/

export function isSafeUploadStorageKey(storageKey: string): boolean {
  return (
    UPLOAD_KEY_PATTERN.test(storageKey)
    || STUDIO_UPLOAD_KEY_PATTERN.test(storageKey)
  )
}

export async function deleteUploadObject(storageKey: string): Promise<void> {
  if (!isSafeUploadStorageKey(storageKey)) {
    return
  }

  if (isR2Configured()) {
    const client = getS3Client()
    const bucket = getR2Config().bucket

    try {
      await client.send(
        new DeleteObjectCommand({
          Bucket: bucket,
          Key: storageKey,
        }),
      )
    } catch {
      // Best-effort discard — ignore missing or permission errors.
    }

    return
  }

  await (await loadLocalUploadStorage()).deleteLocalUpload(storageKey)
}

export async function deleteUploadObjects(storageKeys: string[]): Promise<void> {
  const uniqueKeys = [...new Set(storageKeys.filter(isSafeUploadStorageKey))]

  await Promise.all(uniqueKeys.map((key) => deleteUploadObject(key)))
}
