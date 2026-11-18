import { readFile } from 'node:fs/promises'
import { mimeTypeFromStorageKey } from '../../lib/mediaKind'
import { attachmentDisposition, localUploadPath } from '../../services/uploads/mediaUploadService'

export default defineEventHandler(async (event) => {
  const storageKey = getRouterParam(event, 'path')

  if (!storageKey) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const absolutePath = localUploadPath(storageKey)

  try {
    const buffer = await readFile(absolutePath)
    setHeader(event, 'Content-Type', mimeTypeFromStorageKey(storageKey))

    const download = getQuery(event).download

    if (typeof download === 'string' && download.trim() !== '') {
      setHeader(event, 'Content-Disposition', attachmentDisposition(download.trim()))
    }

    return buffer
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
})
