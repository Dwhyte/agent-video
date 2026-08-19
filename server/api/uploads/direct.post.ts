import { readBody } from 'h3'
import { storeDirectUpload } from '../../services/uploads/mediaUploadService'

export default defineEventHandler(async (event) => {
  const body = await readBody<{
    storageKey?: string
    base64?: string
  }>(event)

  if (!body.storageKey || !body.base64) {
    throw createError({
      statusCode: 400,
      statusMessage: 'storageKey and base64 are required',
    })
  }

  const buffer = Buffer.from(body.base64, 'base64')
  await storeDirectUpload(body.storageKey, buffer)

  return { ok: true as const, storageKey: body.storageKey }
})
