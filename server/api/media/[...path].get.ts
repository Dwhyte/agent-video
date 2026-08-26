import { readFile } from 'node:fs/promises'
import { mimeTypeFromStorageKey } from '../../lib/mediaKind'
import { localUploadPath } from '../../services/uploads/mediaUploadService'

export default defineEventHandler(async (event) => {
  const storageKey = getRouterParam(event, 'path')

  if (!storageKey) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const absolutePath = localUploadPath(storageKey)

  try {
    const buffer = await readFile(absolutePath)
    setHeader(event, 'Content-Type', mimeTypeFromStorageKey(storageKey))
    return buffer
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
})
