import { z } from 'zod'
import { connectionInstructions, type ConnectionEndpoints } from '../../services/mcp/connectionInstructions'
import { createMcpToken, listMcpTokens, revokeMcpToken, updateMcpToken } from '../../services/mcp/mcpTokenService'
import { approveOauth, denyOauth, stashOauthPending } from '../../services/mcp/oauthExchange'
import { withTrpcError } from '../mapServiceError'
import { protectedProcedure, publicProcedure, router } from '../trpc'

const kindSchema = z.enum(['grok_bot', 'grok', 'claude', 'chatgpt'])

function endpoints(siteUrl: string, oauthClientId: string): ConnectionEndpoints {
  const base = siteUrl.replace(/\/$/, '')

  return {
    endpointUrl: `${base}/mcp`,
    sseUrl: `${base}/mcp/sse`,
    oauthClientId,
    authorizationEndpoint: `${base}/oauth/mcp/authorize`,
    tokenEndpoint: `${base}/oauth/mcp/token`,
  }
}

export const mcpRouter = router({
  listTokens: protectedProcedure.query(({ ctx }) =>
    withTrpcError(async () => listMcpTokens(ctx.userId)),
  ),

  createToken: protectedProcedure
    .input(z.object({
      name: z.string().min(1).max(120),
      kind: kindSchema,
      note: z.string().max(500).optional(),
      replaces: z.string().min(1).optional(),
    }))
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        const config = useRuntimeConfig()
        const issued = await createMcpToken(ctx.userId, {
          name: input.name,
          kind: input.kind,
          note: input.note,
          replaces: input.replaces,
        })
        const reconnecting = Boolean(input.replaces)
        const siteEndpoints = endpoints(config.public.siteUrl, config.mcpOauthClientId)

        return {
          id: issued.id,
          kind: issued.kind,
          name: issued.name,
          secret: issued.secret,
          reconnecting,
          instructions: connectionInstructions(issued.kind, siteEndpoints, issued.secret, reconnecting),
          endpoints: siteEndpoints,
        }
      }),
    ),

  updateToken: protectedProcedure
    .input(z.object({
      id: z.string().min(1),
      name: z.string().min(1).max(120),
      note: z.string().max(500).nullable().optional(),
    }))
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => updateMcpToken(ctx.userId, input)),
    ),

  revokeToken: protectedProcedure
    .input(z.object({ id: z.string().min(1) }))
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => {
        await revokeMcpToken(ctx.userId, input.id)

        return { revoked: true as const }
      }),
    ),

  stashOauth: protectedProcedure
    .input(z.object({
      redirect_uri: z.string().optional(),
      state: z.string().optional(),
      client_id: z.string().optional(),
      response_type: z.string().optional(),
      code_challenge: z.string().optional(),
      code_challenge_method: z.string().optional(),
      scope: z.string().optional(),
    }))
    .mutation(({ input }) =>
      withTrpcError(async () => stashOauthPending(input, useRuntimeConfig().mcpOauthClientId)),
    ),

  approveOauth: protectedProcedure
    .input(z.object({ requestId: z.string().min(1) }))
    .mutation(({ ctx, input }) =>
      withTrpcError(async () => ({
        redirectTo: await approveOauth(ctx.userId, input.requestId),
      })),
    ),

  denyOauth: publicProcedure
    .input(z.object({ requestId: z.string().min(1) }))
    .mutation(({ input }) =>
      withTrpcError(async () => ({
        redirectTo: await denyOauth(input.requestId),
      })),
    ),
})
