import type { PinActionTag } from '@prisma/client'

export type PinForMapping = {
  actionTag: PinActionTag
  note: string | null
  timestampStart: number
  timestampEnd: number | null
}

export type MappedVidIqCall = {
  tool: string
  params: Record<string, unknown>
}

export type MapPinResult =
  | { ok: true; call: MappedVidIqCall }
  | { ok: false; unmapped: true; reason: string }

const ACTION_TOOL_MAP: Record<PinActionTag, string> = {
  trim: 'vidiq_edit_media',
  retime_speed: 'vidiq_edit_media',
  caption_edit: 'vidiq_compose',
  transition_swap: 'vidiq_compose',
  add_broll: 'vidiq_generate_broll',
  remove_broll: 'vidiq_edit_media',
}

export function mapPinToTool(pin: PinForMapping): MapPinResult {
  const tool = ACTION_TOOL_MAP[pin.actionTag]

  if (!tool) {
    return {
      ok: false,
      unmapped: true,
      reason: `Unknown action tag: ${pin.actionTag}`,
    }
  }

  return {
    ok: true,
    call: {
      tool,
      params: {
        timestampStart: pin.timestampStart,
        timestampEnd: pin.timestampEnd,
        note: pin.note ?? undefined,
        actionTag: pin.actionTag,
      },
    },
  }
}

export function isVidIqConfigured(): boolean {
  return Boolean(process.env.VIDIQ_API_KEY?.trim())
}

export async function callVidIqTool(
  tool: string,
  params: Record<string, unknown>,
): Promise<{ success: boolean; result: unknown }> {
  if (!isVidIqConfigured()) {
    return {
      success: false,
      result: { stub: true, tool, params },
    }
  }

  const response = await fetch(process.env.VIDIQ_MCP_URL ?? 'https://mcp.vidiq.com/mcp', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${process.env.VIDIQ_API_KEY}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: crypto.randomUUID(),
      method: 'tools/call',
      params: {
        name: tool,
        arguments: params,
      },
    }),
  })

  if (!response.ok) {
    return {
      success: false,
      result: { error: await response.text(), tool, params },
    }
  }

  const payload = await response.json()

  return {
    success: true,
    result: payload,
  }
}
