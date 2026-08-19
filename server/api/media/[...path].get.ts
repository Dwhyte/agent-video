import { readFile } from 'node:fs/promises'
import { localUploadPath } from '../../services/uploads/mediaUploadService'

export default defineEventHandler(async (event) => {
  const storageKey = getRouterParam(event, 'path')

  if (!storageKey) {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }

  const absolutePath = localUploadPath(storageKey)

  try {
    const buffer = await readFile(absolutePath)
    const extension = storageKey.split('.').pop()?.toLowerCase() ?? 'bin'
    const contentType =
      extension === 'mp4'
        ? 'video/mp4'
        : extension === 'mov'
          ? 'video/quicktime'
          : extension === 'png'
            ? 'image/png'
            : extension === 'jpg' || extension === 'jpeg'
              ? 'image/jpeg'
              : 'application/octet-stream'

    setHeader(event, 'Content-Type', contentType)
    return buffer
  } catch {
    throw createError({ statusCode: 404, statusMessage: 'Not found' })
  }
})
