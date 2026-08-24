import type { Reel, SignatureBook } from '@prisma/client'

import { prisma } from '../../lib/prisma'

const DEFAULT_INSTRUCTIONS =
  'You are an expert short-form video editor. Produce a tight first-pass edit with a strong hook, clear pacing, and clean captions.'

export type ResolvedSignature = {
  book: SignatureBook | null
  label: 'Reel' | 'Project' | 'House' | 'Default'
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

  const [projectBook, houseBook] = await Promise.all([
    prisma.signatureBook.findUnique({
      where: {
        ownerType_ownerId: {
          ownerType: 'project',
          ownerId: reel.projectId,
        },
      },
    }),
    prisma.signatureBook.findUnique({
      where: {
        ownerType_ownerId: {
          ownerType: 'user',
          ownerId: reel.userId,
        },
      },
    }),
  ])

  if (projectBook && hasContent(projectBook)) {
    if (projectBook.mode === 'supersede') {
      return {
        book: projectBook,
        label: 'Project',
        instructions: flattenBlocks(projectBook),
      }
    }

    if (
      projectBook.mode === 'addon'
      && houseBook
      && hasContent(houseBook)
    ) {
      return {
        book: projectBook,
        label: 'Project',
        instructions: `${flattenBlocks(houseBook)}\n\n${flattenBlocks(projectBook)}`,
      }
    }

    return {
      book: projectBook,
      label: 'Project',
      instructions: flattenBlocks(projectBook),
    }
  }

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

export async function signatureLabelForReel(
  reel: Reel,
  latestRun: { resolvedSignatureId: string | null } | null,
): Promise<string | null> {
  if (
    latestRun !== null
    && latestRun.resolvedSignatureId === null
    && (reel.status === 'processing' || reel.status === 'uploading')
  ) {
    return null
  }

  const resolved = await resolveSignatureBook(reel)
  return resolved.label
}
