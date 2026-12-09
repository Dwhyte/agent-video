import { PrismaClient } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'

// Node (dev, `nuxt build` without a preset, Trigger, tests): one long-lived client, default engine.
// Cloudflare Worker: Prisma's wasm client over `pg`. Workers cannot reuse sockets across requests,
// so each request gets its own client (see server/plugins/prisma-worker.ts), reached through the
// same `prisma` export so call sites don't change.

export const isWorkerRuntime =
  typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers'

const log: Array<'error' | 'warn'> =
  process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error']

export function createWorkerPrismaClient(connectionString: string): PrismaClient {
  // One connection per request: the Hyperdrive binding (or the Supabase pooler) does the pooling.
  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 1 }), log })
}

let resolveRequestClient: (() => PrismaClient) | null = null

/** Registered by the Worker plugin: returns the current request's client. */
export function setRequestPrismaResolver(resolver: () => PrismaClient): void {
  resolveRequestClient = resolver
}

function requestClient(): PrismaClient {
  if (!resolveRequestClient) {
    throw new Error('Prisma on the Worker is only available inside a request.')
  }

  return resolveRequestClient()
}

function workerPrisma(): PrismaClient {
  return new Proxy({} as PrismaClient, {
    get(_target, prop) {
      const client = requestClient()
      const value = Reflect.get(client, prop, client)

      return typeof value === 'function' ? value.bind(client) : value
    },
  })
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined }

function nodePrisma(): PrismaClient {
  const client = globalForPrisma.prisma ?? new PrismaClient({ log })

  if (process.env.NODE_ENV !== 'production') {
    globalForPrisma.prisma = client
  }

  return client
}

export const prisma: PrismaClient = isWorkerRuntime ? workerPrisma() : nodePrisma()
