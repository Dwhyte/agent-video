import type { H3Event } from 'h3'
import type { PrismaClient } from '@prisma/client'
import {
  createWorkerPrismaClient,
  isWorkerRuntime,
  setRequestPrismaResolver,
} from '../lib/prisma'

type CloudflareEnv = { HYPERDRIVE?: { connectionString?: string } }

type PrismaContext = {
  prisma?: PrismaClient
  cloudflare?: { env?: CloudflareEnv }
}

function connectionString(event: H3Event): string {
  const context = event.context as PrismaContext
  const url = context.cloudflare?.env?.HYPERDRIVE?.connectionString ?? process.env.DATABASE_URL

  if (!url) {
    throw new Error('No database connection: add a HYPERDRIVE binding or DATABASE_URL.')
  }

  return url
}

// One client per request, created on first use. There is deliberately no $disconnect hook:
// MCP and SSE responses keep running queries after the handler returns, and workerd closes a
// request's sockets itself once the request (including its stream) is finished.
export default defineNitroPlugin(() => {
  if (!isWorkerRuntime) {
    return
  }

  setRequestPrismaResolver(() => {
    const event = useEvent()
    const context = event.context as PrismaContext
    context.prisma ??= createWorkerPrismaClient(connectionString(event))

    return context.prisma
  })
})
