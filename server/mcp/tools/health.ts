import { defineMcpTool } from '@nuxtjs/mcp-toolkit/server'

export default defineMcpTool({
  name: 'health',
  description: 'Check that the MCP server and app are running',
  inputSchema: {},
  handler: async () => ({
    ok: true as const,
    service: 'agentvideo',
    checkedAt: new Date().toISOString(),
  }),
})
