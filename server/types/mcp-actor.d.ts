import type { McpActor } from '../services/mcp/mcpIdentity'

declare module 'h3' {
  interface H3EventContext {
    mcpActor?: McpActor
  }
}
