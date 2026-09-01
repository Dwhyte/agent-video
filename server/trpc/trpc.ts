import { initTRPC, TRPCError } from '@trpc/server'
import superjson from 'superjson'
import { z, ZodError } from 'zod'
import { ensureAppUserForWrite } from '../services/auth/ensureAppUser'
import type { Context } from './context'

const t = initTRPC.context<Context>().create({
  transformer: superjson,
  errorFormatter({ shape, error }) {
    const zodError =
      error.cause instanceof ZodError ? z.flattenError(error.cause) : null

    return {
      ...shape,
      data: {
        ...shape.data,
        zodError,
      },
    }
  },
})

export const router = t.router
export const publicProcedure = t.procedure

export const protectedProcedure = t.procedure.use(async ({ ctx, next }) => {
  if (!ctx.userId || !ctx.authUser || !ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' })
  }

  await ensureAppUserForWrite(ctx.userId, ctx.authUser)

  return next({
    ctx: {
      ...ctx,
      userId: ctx.userId,
      user: ctx.user,
      authUser: ctx.authUser,
    },
  })
})
