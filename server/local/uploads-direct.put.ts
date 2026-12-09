import { getQuery, getRequestWebStream, readRawBody } from 'h3'
// Local dev only (registered in nuxt.config.ts when not building for the Worker).
import { isSafeUploadStorageKey } from '../services/uploads/mediaUploadService'
import { storeDirectUpload, storeDirectUploadStream } from '../services/uploads/localUploadStorage'

export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const storageKey = typeof query.storageKey === 'string' ? query.storageKey : ''

  if (!isSafeUploadStorageKey(storageKey)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Invalid storage key',
    })
  }

  const webStream = getRequestWebStream(event)

  if (webStream) {
    await storeDirectUploadStream(
      storageKey,
      webStream as Parameters<typeof storeDirectUploadStream>[1],
    )
    return { ok: true as const, storageKey }
  }

  const buffer = await readRawBody(event, false)

  if (!buffer) {
    throw createError({
      statusCode: 400,
      statusMessage: 'Empty upload body',
    })
  }

  await storeDirectUpload(storageKey, buffer)

  return { ok: true as const, storageKey }
})
