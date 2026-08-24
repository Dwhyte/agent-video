import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3'
import { unlink } from 'node:fs/promises'
import { getSignedUrl } from '@aws-sdk/s3-request-presigner'
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { randomUUID } from 'node:crypto'

export type PresignFileInput = {
  filename: string
  contentType: string
  size: number
}

export type UploadSlot = {
  method: 'PUT' | 'POST'
  url: string
  headers: Record<string, string>
  storageKey: string
  originalFilename: string
  mimeType: string
  sizeBytes: number
}

const PRESIGN_EXPIRY_SECONDS = 600
const LOCAL_UPLOAD_ROOT = join(process.cwd(), '.data', 'uploads')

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
  const config = getR2Config()

  return Boolean(
    config.accessKeyId
    && config.secretAccessKey
    && config.bucket
    && config.endpoint,
  )
}

function getS3Client(): S3Client {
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

export function generateStorageKey(filename: string, prefix = 'uploads'): string {
  return `${prefix}/${randomUUID()}.${extensionFromFilename(filename)}`
}

export async function createUploadUrls(
  files: PresignFileInput[],
): Promise<UploadSlot[]> {
  if (isR2Configured()) {
    const client = getS3Client()
    const bucket = getR2Config().bucket
    const uploads: UploadSlot[] = []

    for (const file of files) {
      const storageKey = generateStorageKey(file.filename)
      const command = new PutObjectCommand({
        Bucket: bucket,
        Key: storageKey,
        ContentType: file.contentType,
      })

      const url = await getSignedUrl(client, command, {
        expiresIn: PRESIGN_EXPIRY_SECONDS,
      })

      uploads.push({
        method: 'PUT',
        url,
        headers: {
          'Content-Type': file.contentType,
        },
        storageKey,
        originalFilename: file.filename,
        mimeType: file.contentType,
        sizeBytes: file.size,
      })
    }

    return uploads
  }

  return files.map((file) => {
    const storageKey = generateStorageKey(file.filename)

    return {
      method: 'POST',
      url: '/api/uploads/direct',
      headers: {},
      storageKey,
      originalFilename: file.filename,
      mimeType: file.contentType,
      sizeBytes: file.size,
    }
  })
}

export async function storeDirectUpload(
  storageKey: string,
  buffer: Buffer,
): Promise<void> {
  const absolutePath = join(LOCAL_UPLOAD_ROOT, storageKey)
  await mkdir(dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, buffer)
}

export async function resolveMediaReadUrl(storageKey: string): Promise<string> {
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

    return getSignedUrl(client, command, { expiresIn: 3600 })
  }

  return `/api/media/${storageKey}`
}

export function localUploadPath(storageKey: string): string {
  return join(LOCAL_UPLOAD_ROOT, storageKey)
}

const UPLOAD_KEY_PATTERN = /^uploads\/[a-zA-Z0-9._-]+$/

export function isSafeUploadStorageKey(storageKey: string): boolean {
  return UPLOAD_KEY_PATTERN.test(storageKey)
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

  try {
    await unlink(localUploadPath(storageKey))
  } catch {
    // Best-effort discard — ignore missing files.
  }
}

export async function deleteUploadObjects(storageKeys: string[]): Promise<void> {
  const uniqueKeys = [...new Set(storageKeys.filter(isSafeUploadStorageKey))]

  await Promise.all(uniqueKeys.map((key) => deleteUploadObject(key)))
}
