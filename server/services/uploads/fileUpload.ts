// Node-only: upload a file from local disk. Used by Trigger tasks (ffmpeg output), never by routes.
import { createReadStream } from 'node:fs'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import { getS3Client, isR2Configured, r2Bucket } from './mediaUploadService'
import { storeDirectUploadStream } from './localUploadStorage'

export { localUploadPath } from './localUploadStorage'

export async function uploadObjectFromPath(
  storageKey: string,
  filePath: string,
  contentType: string,
): Promise<void> {
  if (isR2Configured()) {
    await getS3Client().send(
      new PutObjectCommand({
        Bucket: r2Bucket(),
        Key: storageKey,
        Body: createReadStream(filePath),
        ContentType: contentType,
      }),
    )

    return
  }

  await storeDirectUploadStream(storageKey, createReadStream(filePath))
}
