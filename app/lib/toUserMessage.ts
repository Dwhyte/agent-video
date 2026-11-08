import { TRPCClientError } from '@trpc/client'

type ZodFlattened = {
  formErrors: string[]
  fieldErrors: Record<string, string[]>
}

function looksLikeZodJson(message: string): boolean {
  const trimmed = message.trim()

  return trimmed.startsWith('[') && trimmed.includes('"code"')
}

function firstFlattenedMessage(flattened: ZodFlattened | undefined): string | null {
  if (!flattened) {
    return null
  }

  const fieldMessage = Object.values(flattened.fieldErrors)
    .flat()
    .find((value) => typeof value === 'string' && value.length > 0)

  if (fieldMessage) {
    return fieldMessage
  }

  return flattened.formErrors.find((value) => value.length > 0) ?? null
}

export function isNotFoundError(error: unknown): boolean {
  return error instanceof TRPCClientError && error.data?.code === 'NOT_FOUND'
}

export function toUserMessage(
  error: unknown,
  fallback = 'Something went wrong. Try again.',
): string {
  if (error instanceof TRPCClientError) {
    const flattened = error.data?.zodError as ZodFlattened | undefined
    const zodMessage = firstFlattenedMessage(flattened)

    if (zodMessage) {
      return zodMessage
    }

    if (error.data?.code === 'UNAUTHORIZED') {
      return 'Sign in to continue.'
    }

    if (error.data?.code === 'INTERNAL_SERVER_ERROR') {
      return fallback
    }

    if (typeof error.message === 'string' && error.message.length > 0) {
      if (!looksLikeZodJson(error.message)) {
        return error.message
      }
    }

    return fallback
  }

  if (error instanceof Error && error.message.length > 0) {
    if (!looksLikeZodJson(error.message)) {
      return error.message
    }
  }

  return fallback
}
