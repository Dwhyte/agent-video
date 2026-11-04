import { prisma } from '../../lib/prisma'

const RESERVED = new Set([
  'auth',
  'api',
  'internal',
  'loading',
  'login',
  'register',
  'onboarding',
  'settings',
  'dashboard',
  'home',
  'connections',
  'takes',
  'oauth',
  'mcp',
])

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789'

export function workspaceBase(source: string): string {
  const first = source.trim().split(/\s+/)[0] ?? ''
  const slug = first
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32)
    .replace(/-+$/g, '')

  return slug || 'workspace'
}

function randomSuffix(length = 6): string {
  const bytes = new Uint8Array(length)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (byte) => ALPHABET[byte % ALPHABET.length]).join('')
}

export async function generateWorkspaceSlug(source: string): Promise<string> {
  const base = workspaceBase(source)

  for (let attempt = 0; attempt < 20; attempt += 1) {
    const candidate = `${base}-${randomSuffix()}`

    if (RESERVED.has(candidate)) {
      continue
    }

    const existing = await prisma.user.findFirst({
      where: { workspaceSlug: candidate },
      select: { id: true },
    })

    if (!existing) {
      return candidate
    }
  }

  return `${base}-${randomSuffix(10)}`
}
