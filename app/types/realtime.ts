import type { TakeProxyStatus } from '@prisma/client'

export type ProjectReviewUpdatedPayload = {
  projectId: string
  updatedAt: string
}

export type TakeUpdatedPayload = ProjectReviewUpdatedPayload & {
  takeId: string
  reelId: string
  proxyStatus: TakeProxyStatus
  shadowAttempt: number
  encodeError: string | null
  durationSeconds: number | null
  width: number | null
  height: number | null
  posterR2Key: string | null
}
