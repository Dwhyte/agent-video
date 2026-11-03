import type { LegacyReel as Reel, SignatureBook } from '@prisma/client'

import { prisma } from '../../lib/prisma'

const DEFAULT_INSTRUCTIONS =
  'You are an expert short-form video editor. Produce a tight first-pass edit with a strong hook, clear pacing, and clean captions.'

export type ResolvedSignature = {
  book: SignatureBook | null
  label: 'Reel' | 'House' | 'Default'
  instructions: string
}

function hasContent(book: SignatureBook): boolean {
  const blocks = book.blocks

  return Array.isArray(blocks) && blocks.length > 0
}

function flattenBlocks(book: SignatureBook): string {
  const blocks = book.blocks

  if (!Array.isArray(blocks) || blocks.length === 0) {
    return DEFAULT_INSTRUCTIONS
  }

  const lines: string[] = []

  for (const block of blocks) {
    if (typeof block === 'string') {
      lines.push(block)
      continue
    }

    if (block && typeof block === 'object') {
      const record = block as Record<string, unknown>
      const text = record.text ?? record.content

      if (typeof text === 'string' && text !== '') {
        lines.push(text)
      }
    }
  }

  if (lines.length === 0) {
    return DEFAULT_INSTRUCTIONS
  }

  return lines.join('\n')
}

export async function resolveSignatureBook(reel: Reel): Promise<ResolvedSignature> {
  const reelBook = await prisma.signatureBook.findUnique({
    where: {
      ownerType_ownerId: {
        ownerType: 'reel',
        ownerId: reel.id,
      },
    },
  })

  if (reelBook && hasContent(reelBook)) {
    return {
      book: reelBook,
      label: 'Reel',
      instructions: flattenBlocks(reelBook),
    }
  }

  const houseBook = await prisma.signatureBook.findUnique({
    where: {
      ownerType_ownerId: {
        ownerType: 'user',
        ownerId: reel.userId,
      },
    },
  })

  if (houseBook && hasContent(houseBook)) {
    return {
      book: houseBook,
      label: 'House',
      instructions: flattenBlocks(houseBook),
    }
  }

  return {
    book: null,
    label: 'Default',
    instructions: DEFAULT_INSTRUCTIONS,
  }
}

type ReelSignatureLabelInput = {
  id: string
  userId: string
  status: Reel['status']
}

function shouldOmitSignatureLabel(
  reel: Pick<ReelSignatureLabelInput, 'status'>,
  latestRun: { resolvedSignatureId: string | null } | null,
): boolean {
  return (
    latestRun !== null
    && latestRun.resolvedSignatureId === null
    && (reel.status === 'processing' || reel.status === 'uploading')
  )
}

function labelFromBooks(
  reel: Pick<ReelSignatureLabelInput, 'id' | 'userId'>,
  booksByOwner: Map<string, SignatureBook>,
): ResolvedSignature['label'] {
  const reelBook = booksByOwner.get(`reel:${reel.id}`)

  if (reelBook && hasContent(reelBook)) {
    return 'Reel'
  }

  const houseBook = booksByOwner.get(`user:${reel.userId}`)

  if (houseBook && hasContent(houseBook)) {
    return 'House'
  }

  return 'Default'
}

export async function signatureLabelForReel(
  reel: Reel,
  latestRun: { resolvedSignatureId: string | null } | null,
): Promise<string | null> {
  if (shouldOmitSignatureLabel(reel, latestRun)) {
    return null
  }

  const resolved = await resolveSignatureBook(reel)
  return resolved.label
}

export async function signatureLabelsForReels(
  reels: Array<
    ReelSignatureLabelInput & {
      latestRun: { resolvedSignatureId: string | null } | null
    }
  >,
): Promise<Map<string, string | null>> {
  const labels = new Map<string, string | null>()

  if (reels.length === 0) {
    return labels
  }

  const pending = reels.filter(
    (reel) => !shouldOmitSignatureLabel(reel, reel.latestRun),
  )

  for (const reel of reels) {
    if (shouldOmitSignatureLabel(reel, reel.latestRun)) {
      labels.set(reel.id, null)
    }
  }

  if (pending.length === 0) {
    return labels
  }

  const books = await prisma.signatureBook.findMany({
    where: {
      OR: [
        {
          ownerType: 'reel',
          ownerId: { in: pending.map((reel) => reel.id) },
        },
        {
          ownerType: 'user',
          ownerId: { in: [...new Set(pending.map((reel) => reel.userId))] },
        },
      ],
    },
  })
  const booksByOwner = new Map(
    books.map((book) => [`${book.ownerType}:${book.ownerId}`, book]),
  )

  for (const reel of pending) {
    labels.set(reel.id, labelFromBooks(reel, booksByOwner))
  }

  return labels
}
