import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildMcpToolNamespace,
  discoverMcpServerTools,
  getEnabledMcpTools,
  invokeMcpServerTool,
  mapMcpToolsToDefinitions,
  normalizeMcpServerUrl,
  parseMcpRpcPayload,
  resolveMcpToolCall,
} from './mcp-client.ts'

test('normalizeMcpServerUrl accepts HTTPS and loopback HTTP and rejects unsafe URLs', () => {
  const https = normalizeMcpServerUrl('https://mcp.example.com/v1/mcp')
  assert.equal(https.ok, true)
  assert.equal(https.isLocal, false)
  assert.equal(https.originPattern, 'https://mcp.example.com/*')

  const local = normalizeMcpServerUrl('http://127.0.0.1:8787/mcp')
  assert.equal(local.ok, true)
  assert.equal(local.isLocal, true)
  assert.equal(local.originPattern, 'http://127.0.0.1:8787/*')

  const localhost = normalizeMcpServerUrl('http://localhost:3000/mcp')
  assert.equal(localhost.ok, true)
  assert.equal(localhost.isLocal, true)

  assert.equal(normalizeMcpServerUrl('http://example.com/mcp').ok, false)
  assert.equal(normalizeMcpServerUrl('javascript:alert(1)').ok, false)
  assert.equal(normalizeMcpServerUrl('https://user:pass@mcp.example.com/mcp').ok, false)
})

test('namespacing, mapping, and lossless resolution work for mixed-case/hyphenated tool names', () => {
  assert.equal(buildMcpToolNamespace('My CRM', 'get-lead.v2'), 'mcp_my_crm_get_lead_v2')

  const { tools, rawNames } = mapMcpToolsToDefinitions('My CRM', [
    {
      name: 'get-lead.v2',
      description: 'Fetch a lead record',
      inputSchema: {
        type: 'object',
        properties: { leadId: { type: 'string', description: 'Lead ID' } },
        required: ['leadId'],
      },
    },
  ])
  assert.equal(tools.length, 1)
  assert.equal(tools[0].tier, 'external')
  assert.equal(tools[0].name, 'mcp_my_crm_get_lead_v2')
  assert.deepEqual(tools[0].inputSchema.required, ['leadId'])

  const servers = [
    { id: 's1', name: 'My CRM', url: 'https://mcp.example.com/mcp', enabled: true, tools, rawToolNames: rawNames },
    { id: 's2', name: 'Disabled', url: 'https://off.example.com/mcp', enabled: false, tools: [{ name: 'mcp_off_x', description: 'x', tier: 'external', inputSchema: { type: 'object', properties: {} } }] },
  ]
  assert.equal(getEnabledMcpTools(servers).length, 1)
  const resolved = resolveMcpToolCall('mcp_my_crm_get_lead_v2', servers)
  assert.equal(resolved?.rawToolName, 'get-lead.v2')
  assert.equal(resolved?.server.id, 's1')
  assert.equal(resolveMcpToolCall('mcp_off_x', servers), null)
})

test('parseMcpRpcPayload parses JSON and Streamable HTTP SSE streams', () => {
  const json = parseMcpRpcPayload('{"jsonrpc":"2.0","id":1,"result":{"ok":true}}', 'application/json')
  assert.equal(json.id, 1)

  const sse = parseMcpRpcPayload(
    'event: message\ndata: {"jsonrpc":"2.0","id":2,"result":{"content":[{"type":"text","text":"pong"}]}}\n\n',
    'text/event-stream',
  )
  assert.equal(sse.id, 2)
  assert.equal(sse.result.content[0].text, 'pong')
})

test('discoverMcpServerTools and invokeMcpServerTool support JSON, SSE, auth header, and errors', async () => {
  const seenAuth = []
  const mockFetch = async (_url, opts) => {
    seenAuth.push(opts.headers.Authorization)
    const body = JSON.parse(opts.body)
    if (body.method === 'initialize') {
      return {
        ok: true,
        headers: { get: (k) => (k.toLowerCase() === 'mcp-session-id' ? 'sess-1' : 'application/json') },
        text: async () => JSON.stringify({ jsonrpc: '2.0', id: body.id, result: {} }),
      }
    }
    if (body.method === 'tools/list') {
      return {
        ok: true,
        headers: { get: () => 'application/json' },
        text: async () =>
          JSON.stringify({
            jsonrpc: '2.0',
            id: body.id,
            result: {
              tools: [{ name: 'ping-agent', description: 'Ping peer', inputSchema: { type: 'object', properties: { msg: { type: 'string' } } } }],
            },
          }),
      }
    }
    if (body.method === 'tools/call') {
      if (body.params.arguments.fail) {
        return {
          ok: true,
          headers: { get: () => 'application/json' },
          text: async () => JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { isError: true, content: [{ type: 'text', text: 'boom' }] } }),
        }
      }
      return {
        ok: true,
        headers: { get: () => 'text/event-stream' },
        text: async () => `data: ${JSON.stringify({ jsonrpc: '2.0', id: body.id, result: { content: [{ type: 'text', text: 'pong from mcp' }] } })}\n\n`,
      }
    }
    throw new Error('Unexpected method')
  }

  const discovered = await discoverMcpServerTools(
    { name: 'Demo', url: 'http://127.0.0.1:8787/mcp', bearerToken: 'secret-tok' },
    mockFetch,
  )
  assert.equal(discovered.tools.length, 1)
  assert.equal(discovered.tools[0].name, 'mcp_demo_ping_agent')
  assert.equal(discovered.rawNames.mcp_demo_ping_agent, 'ping-agent')
  assert.equal(seenAuth[0], 'Bearer secret-tok')

  const ok = await invokeMcpServerTool(
    { url: 'http://127.0.0.1:8787/mcp', bearerToken: 'secret-tok' },
    'ping-agent',
    { msg: 'hi' },
    mockFetch,
  )
  assert.equal(ok, 'pong from mcp')

  await assert.rejects(
    () => invokeMcpServerTool({ url: 'http://127.0.0.1:8787/mcp' }, 'ping-agent', { fail: true }, mockFetch),
    /boom/,
  )
})
