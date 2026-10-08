import type { McpConnectionKind } from './mcpIdentity'
import { MCP_SCOPE } from './mcpIdentity'

export type ConnectionEndpoints = {
  endpointUrl: string
  sseUrl: string
  oauthClientId: string
  authorizationEndpoint: string
  tokenEndpoint: string
}

export function grokBotReconnectPrompt(sseUrl: string, token: string): string {
  return [
    'Replace the Evie custom MCP connector. Remove the current one. Do not add a second connector.',
    '',
    `SSE URL: ${sseUrl}`,
    `Bearer token: ${token}`,
    `Send this header on every request: Authorization: Bearer ${token}`,
  ].join('\n')
}

export function connectionInstructions(
  kind: McpConnectionKind,
  endpoints: ConnectionEndpoints,
  secret: string | null,
  reconnecting: boolean,
): string {
  if (kind === 'grok_bot') {
    if (reconnecting && secret) {
      return grokBotReconnectPrompt(endpoints.sseUrl, secret)
    }

    if (!secret) {
      return [
        'Add this as a custom MCP connector.',
        '',
        `SSE URL: ${endpoints.sseUrl}`,
        'The bearer token is only available right after you create the connection.',
      ].join('\n')
    }

    const lines = [
      'Add this as a custom MCP connector.',
      '',
      `SSE URL: ${endpoints.sseUrl}`,
      `Bearer token: ${secret}`,
      `It is not open. Send this header on every request: Authorization: Bearer ${secret}`,
    ]

    return lines.join('\n')
  }

  if (kind === 'grok') {
    return JSON.stringify(
      {
        serverUrl: endpoints.sseUrl,
        clientId: endpoints.oauthClientId,
        clientSecret: '',
        authorizationEndpoint: endpoints.authorizationEndpoint,
        tokenEndpoint: endpoints.tokenEndpoint,
        scope: MCP_SCOPE,
        tokenEndpointAuthMethod: 'none',
      },
      null,
      2,
    )
  }

  const header = secret ? `Bearer ${secret}` : 'Bearer YOUR_TOKEN'
  const lines = [
    'Connect a custom MCP in Codex.',
    '',
    'Type: Streamable HTTP',
    'STDIO is a local process. Evie is a Streamable HTTP server.',
    '',
    `URL: ${endpoints.endpointUrl}`,
    'Bearer token env var: leave empty.',
    '',
    'Header name: Authorization',
    `Header value: ${header}`,
    'Headers from environment variables: leave empty.',
    '',
    '[mcp_servers.evie]',
    'enabled = true',
    `url = "${endpoints.endpointUrl}"`,
    `http_headers = { Authorization = "${header}" }`,
  ]

  if (reconnecting) {
    lines.unshift('Replace the existing Evie connector with this one. Do not add a second connector.', '')
  }

  if (!secret) {
    lines.push('', 'The token is only available right after you create the connection.')
  }

  if (kind === 'claude') {
    const config = JSON.stringify(
      {
        mcpServers: {
          agentvideo: {
            type: 'http',
            url: endpoints.endpointUrl,
            headers: {
              Authorization: header,
            },
          },
        },
      },
      null,
      2,
    )

    if (reconnecting) {
      return `Replace the existing Evie connector with this one. Do not add a second connector.\n\n${config}`
    }

    return config
  }

  return lines.join('\n')
}
