import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { ServiceError } from '../../lib/ServiceError'
import { completeRenderUpload } from '../../services/studio/studioReelService'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'complete_render_upload',
  description: 'Step 2 of 2. Call this after every PUT from begin_render_upload succeeded. Returns deep_link and a download url that expires in about an hour.',
  inputSchema: {
    reel_id: z.string().min(1),
    take_id: z.string().min(1),
    storage_key: z.string().min(1).max(1024),
    filename: z.string().min(1).max(255),
    size_bytes: z.number().int().positive(),
    upload_id: z.string().optional(),
    parts: z.array(z.object({
      part_number: z.number().int().positive(),
      etag: z.string().min(1),
    })).optional(),
  },
  handler: async (input) => {
    try {
      const siteUrl = useRuntimeConfig().public.siteUrl

      return await runMcpTool(
        'complete_render_upload',
        {
          reel_id: input.reel_id,
          take_id: input.take_id,
          filename: input.filename,
          part_count: input.parts?.length ?? 0,
        },
        async (actor) => {
          const result = await completeRenderUpload(actor.userId, siteUrl, {
            reelId: input.reel_id,
            takeId: input.take_id,
            storageKey: input.storage_key,
            filename: input.filename,
            sizeBytes: input.size_bytes,
            uploadId: input.upload_id,
            parts: input.parts,
          })

          return {
            result,
            reelId: result.reel_id,
            takeId: result.take_id,
          }
        },
      )
    } catch (error) {
      if (error instanceof ServiceError) {
        mcpError(error.message)
      }

      throw error
    }
  },
})
