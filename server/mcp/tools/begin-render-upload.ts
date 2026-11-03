import { z } from 'zod'
import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'
import { ServiceError } from '../../lib/ServiceError'
import { beginRenderUpload } from '../../services/studio/studioReelService'
import { mcpError, runMcpTool } from '../../services/mcp/runTool'

export default defineMcpTool({
  name: 'begin_render_upload',
  description: 'Step 1 of 2 to put a finished H.264/AAC .mp4 back on a reel. Do not send the video bytes. Returns take_id, storage_key, and signed PUT URLs that expire in about 15 minutes.',
  inputSchema: {
    reel_id: z.string().min(1),
    filename: z.string().min(1).max(255),
    content_type: z.string().min(1),
    size_bytes: z.number().int().positive(),
  },
  handler: async ({ reel_id, filename, content_type, size_bytes }) => {
    try {
      return await runMcpTool(
        'begin_render_upload',
        { reel_id, filename, size_bytes },
        async (actor) => {
          const result = await beginRenderUpload(actor.userId, {
            reelId: reel_id,
            filename,
            contentType: content_type,
            sizeBytes: size_bytes,
          })

          return {
            result,
            logResult: {
              take_id: result.take_id,
              storage_key: result.storage_key,
              method: result.upload.method,
              part_count: result.upload.method === 'multipart' ? result.upload.parts.length : 1,
            },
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
