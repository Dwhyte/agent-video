// Node-only: local disk storage for dev without R2 (UPLOAD_STORAGE=local or missing R2 keys).
// Route-reachable code must only load this through a dynamic import on the non-R2 branch,
// so the Cloudflare Worker build never needs it at runtime.
import { createWriteStream } from 'node:fs'
import { access, mkdir, readFile, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { Readable } from 'node:stream'
import type { ReadableStream as NodeWebReadableStream } from 'node:stream/web'

const LOCAL_UPLOAD_ROOT = join(process.cwd(), '.data', 'uploads')

export function localUploadPath(storageKey: string): string {
  return join(LOCAL_UPLOAD_ROOT, storageKey)
}

export async function storeDirectUpload(storageKey: string, buffer: Buffer): Promise<void> {
  const absolutePath = localUploadPath(storageKey)
  await mkdir(dirname(absolutePath), { recursive: true })
  await writeFile(absolutePath, buffer)
}

export async function storeDirectUploadStream(
  storageKey: string,
  body: NodeWebReadableStream | Readable,
): Promise<void> {
  const absolutePath = localUploadPath(storageKey)
  await mkdir(dirname(absolutePath), { recursive: true })

  const nodeStream =
    body instanceof Readable
      ? body
      : Readable.fromWeb(body as import('stream/web').ReadableStream)

  await pipeline(nodeStream, createWriteStream(absolutePath))
}

export async function localUploadExists(storageKey: string): Promise<boolean> {
  try {
    await access(localUploadPath(storageKey))

    return true
  } catch {
    return false
  }
}

export function readLocalUpload(storageKey: string): Promise<Buffer> {
  return readFile(localUploadPath(storageKey))
}

export async function deleteLocalUpload(storageKey: string): Promise<void> {
  try {
    await unlink(localUploadPath(storageKey))
  } catch {
    // Best-effort discard — ignore missing files.
  }
}
