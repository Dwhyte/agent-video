export function resolveMcpUrl(siteUrl: string, mcpUrl = ''): string {
  return mcpUrl || `${siteUrl.replace(/\/+$/, '')}/mcp`
}
