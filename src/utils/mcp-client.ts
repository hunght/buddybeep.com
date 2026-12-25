import type { ToolDefinition } from './group-tools'

export interface McpServerConfig {
  id: string
  name: string
  url: string
  enabled: boolean
  bearerToken?: string
  tools: ToolDefinition[]
  rawToolNames?: Record<string, string>
  lastSyncedAt?: string
  lastError?: string
}

export const MAX_MCP_RESULT_CHARS = 6000
const MCP_PROTOCOL_VERSION = '2025-03-26'

function isLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase()
  return lower === 'localhost' || lower === '127.0.0.1' || lower === '[::1]' || lower === '::1'
}

export function normalizeMcpServerUrl(
  raw: string,
): { ok: true; url: string; originPattern: string; isLocal: boolean } | { ok: false; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) {
    return { ok: false, error: 'Enter an MCP server URL.' }
  }
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return { ok: false, error: 'Invalid URL. Use https://… or http://127.0.0.1:PORT/mcp.' }
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Embedded URL credentials are not allowed. Use a Bearer token instead.' }
  }
  const local = isLoopbackHost(parsed.hostname)
  if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && local)) {
    return {
      ok: true,
      url: parsed.toString(),
      originPattern: `${parsed.origin}/*`,
      isLocal: local,
    }
  }
  return { ok: false, error: 'MCP endpoints must use HTTPS (or HTTP on localhost / 127.0.0.1).' }
}

export function slugifyServerName(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 24) || 'server'
  )
}

export function buildMcpToolNamespace(serverName: string, rawToolName: string): string {
  const serverSlug = slugifyServerName(serverName)
  const toolSlug = rawToolName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 40)
  return `mcp_${serverSlug}_${toolSlug || 'tool'}`
}

export function parseMcpRpcPayload(bodyText: string, contentType = ''): Record<string, unknown> {
  const trimmed = bodyText.trim()
  if (!trimmed) {
    throw new Error('MCP server returned an empty response.')
  }
  const isSse = contentType.toLowerCase().includes('text/event-stream') || /^data:/m.test(trimmed)
  if (isSse) {
    const lines = trimmed.split(/\r?\n/)
    let lastJson: Record<string, unknown> | null = null
    for (const line of lines) {
      if (!line.startsWith('data:')) continue
      const data = line.slice(5).trim()
      if (!data || data === '[DONE]') continue
      try {
        const obj = JSON.parse(data) as Record<string, unknown>
        if (obj && typeof obj === 'object') lastJson = obj
      } catch {
        // Ignore non-JSON SSE event lines
      }
    }
    if (lastJson) return lastJson
    throw new Error('Could not parse JSON-RPC message from MCP SSE stream.')
  }
  const parsed = JSON.parse(trimmed) as Record<string, unknown>
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('MCP server returned invalid JSON-RPC payload.')
  }
  return parsed
}

export function mapMcpToolsToDefinitions(
  serverName: string,
  rawTools: unknown[],
): { tools: ToolDefinition[]; rawNames: Record<string, string> } {
  const tools: ToolDefinition[] = []
  const rawNames: Record<string, string> = {}
  const used = new Set<string>()

  for (const item of rawTools) {
    if (!item || typeof item !== 'object') continue
    const rec = item as { name?: unknown; description?: unknown; inputSchema?: unknown }
    if (typeof rec.name !== 'string' || !rec.name.trim()) continue
    const rawName = rec.name.trim()
    const base = buildMcpToolNamespace(serverName, rawName)
    let namespaced = base
    let counter = 2
    while (used.has(namespaced)) {
      namespaced = `${base}_${counter++}`
    }
    used.add(namespaced)
    rawNames[namespaced] = rawName

    const schemaObj =
      rec.inputSchema && typeof rec.inputSchema === 'object' ? (rec.inputSchema as Record<string, unknown>) : {}
    const rawProps =
      schemaObj.properties && typeof schemaObj.properties === 'object'
        ? (schemaObj.properties as Record<string, unknown>)
        : {}
    const properties: Record<string, { type: string; description: string }> = {}
    for (const [k, v] of Object.entries(rawProps)) {
      const prop = (v && typeof v === 'object' ? v : {}) as { type?: unknown; description?: unknown }
      properties[k] = {
        type: typeof prop.type === 'string' ? prop.type : 'string',
        description: typeof prop.description === 'string' ? prop.description : '',
      }
    }
    const required = Array.isArray(schemaObj.required)
      ? schemaObj.required.filter((r): r is string => typeof r === 'string')
      : undefined

    tools.push({
      name: namespaced,
      description:
        typeof rec.description === 'string' && rec.description.trim()
          ? `[MCP: ${serverName}] ${rec.description.trim()}`
          : `[MCP: ${serverName}] Tool ${rawName}`,
      tier: 'external',
      inputSchema: {
        type: 'object',
        properties,
        ...(required?.length ? { required } : {}),
      },
    })
  }

  return { tools, rawNames }
}

export function getEnabledMcpTools(servers: McpServerConfig[]): ToolDefinition[] {
  return servers.filter((s) => s.enabled).flatMap((s) => s.tools ?? [])
}

export function resolveMcpToolCall(
  namespacedTool: string,
  servers: McpServerConfig[],
): { server: McpServerConfig; rawToolName: string } | null {
  for (const server of servers) {
    if (!server.enabled) continue
    if (server.rawToolNames && server.rawToolNames[namespacedTool]) {
      return { server, rawToolName: server.rawToolNames[namespacedTool] }
    }
    const match = (server.tools ?? []).find((t) => t.name === namespacedTool)
    if (match) {
      const prefix = `mcp_${slugifyServerName(server.name)}_`
      const fallbackRaw = namespacedTool.startsWith(prefix) ? namespacedTool.slice(prefix.length) : namespacedTool
      return { server, rawToolName: fallbackRaw }
    }
  }
  return null
}

export function extractMcpCallResultText(result: unknown): string {
  if (result === null || result === undefined) return '(no output)'
  if (typeof result === 'string') return result.slice(0, MAX_MCP_RESULT_CHARS)
  if (typeof result === 'object') {
    const obj = result as { content?: unknown }
    if (Array.isArray(obj.content)) {
      const parts = obj.content
        .map((block) => {
          if (!block || typeof block !== 'object') return ''
          const b = block as { type?: unknown; text?: unknown }
          if (b.type === 'text' && typeof b.text === 'string') return b.text
          return JSON.stringify(block)
        })
        .filter(Boolean)
      if (parts.length) return parts.join('\n').slice(0, MAX_MCP_RESULT_CHARS)
    }
  }
  try {
    return JSON.stringify(result, null, 2).slice(0, MAX_MCP_RESULT_CHARS)
  } catch {
    return String(result).slice(0, MAX_MCP_RESULT_CHARS)
  }
}

function buildHeaders(bearerToken?: string, sessionId?: string): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  }
  if (bearerToken?.trim()) {
    headers.Authorization = `Bearer ${bearerToken.trim()}`
  }
  if (sessionId) {
    headers['Mcp-Session-Id'] = sessionId
  }
  return headers
}

async function postRpc(
  url: string,
  payload: Record<string, unknown>,
  bearerToken: string | undefined,
  sessionId: string | undefined,
  fetchImpl: typeof fetch,
): Promise<{ data: Record<string, unknown>; sessionId?: string }> {
  const res = await fetchImpl(url, {
    method: 'POST',
    headers: buildHeaders(bearerToken, sessionId),
    body: JSON.stringify(payload),
  })
  const nextSessionId = res.headers?.get?.('mcp-session-id') ?? res.headers?.get?.('Mcp-Session-Id') ?? sessionId
  if (!res.ok) {
    throw new Error(`MCP HTTP ${res.status}: ${res.statusText || 'Request failed'}`)
  }
  const text = await res.text()
  const contentType = res.headers?.get?.('content-type') ?? ''
  return { data: parseMcpRpcPayload(text, contentType), sessionId: nextSessionId }
}

export async function discoverMcpServerTools(
  server: Pick<McpServerConfig, 'name' | 'url' | 'bearerToken'>,
  fetchImpl: typeof fetch = fetch,
): Promise<{ tools: ToolDefinition[]; rawNames: Record<string, string> }> {
  const check = normalizeMcpServerUrl(server.url)
  if (!check.ok) throw new Error(check.error)

  let sessionId: string | undefined
  try {
    const init = await postRpc(
      check.url,
      {
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: MCP_PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: { name: 'BuddyBeep', version: '2.0.0' },
        },
      },
      server.bearerToken,
      undefined,
      fetchImpl,
    )
    sessionId = init.sessionId
  } catch {
    // Allow simple stateless MCP servers that only implement tools/list
  }

  const list = await postRpc(
    check.url,
    { jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} },
    server.bearerToken,
    sessionId,
    fetchImpl,
  )
  if (list.data.error && typeof list.data.error === 'object') {
    const msg = (list.data.error as { message?: unknown }).message
    throw new Error(typeof msg === 'string' ? msg : 'MCP tools/list failed.')
  }
  const result = list.data.result as { tools?: unknown } | undefined
  const rawTools = Array.isArray(result?.tools) ? result.tools : []
  return mapMcpToolsToDefinitions(server.name, rawTools)
}

export async function invokeMcpServerTool(
  server: Pick<McpServerConfig, 'url' | 'bearerToken'>,
  rawToolName: string,
  args: Record<string, unknown>,
  fetchImpl: typeof fetch = fetch,
): Promise<string> {
  const check = normalizeMcpServerUrl(server.url)
  if (!check.ok) throw new Error(check.error)

  const rpc = await postRpc(
    check.url,
    {
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: {
        name: rawToolName,
        arguments: args,
      },
    },
    server.bearerToken,
    undefined,
    fetchImpl,
  )
  if (rpc.data.error && typeof rpc.data.error === 'object') {
    const msg = (rpc.data.error as { message?: unknown }).message
    throw new Error(typeof msg === 'string' ? msg : 'MCP tool call failed.')
  }
  const result = rpc.data.result as { isError?: boolean; content?: unknown } | undefined
  const text = extractMcpCallResultText(result)
  if (result?.isError) {
    throw new Error(text || 'MCP tool returned an error.')
  }
  return text
}
