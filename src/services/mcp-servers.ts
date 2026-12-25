import Browser from 'webextension-polyfill'
import { McpServerConfig } from '~utils/mcp-client'

const STORAGE_KEY = 'buddybeep_mcp_servers_v1'

let writeQueue: Promise<unknown> = Promise.resolve()

function enqueueWrite<T>(fn: () => Promise<T>): Promise<T> {
  const next = writeQueue.then(fn, fn)
  writeQueue = next.then(
    () => undefined,
    () => undefined,
  )
  return next
}

export async function loadMcpServers(): Promise<McpServerConfig[]> {
  try {
    const result = await Browser.storage.local.get(STORAGE_KEY)
    const raw = result[STORAGE_KEY]
    if (Array.isArray(raw)) {
      return raw as McpServerConfig[]
    }
  } catch {
    // Fallback to empty list
  }
  return []
}

export async function saveMcpServers(servers: McpServerConfig[]): Promise<void> {
  await Browser.storage.local.set({ [STORAGE_KEY]: servers })
}

export async function upsertMcpServer(server: McpServerConfig): Promise<McpServerConfig[]> {
  return enqueueWrite(async () => {
    const current = await loadMcpServers()
    const idx = current.findIndex((s) => s.id === server.id)
    const next = idx >= 0 ? current.map((s, i) => (i === idx ? server : s)) : [...current, server]
    await saveMcpServers(next)
    return next
  })
}

export async function removeMcpServer(id: string): Promise<McpServerConfig[]> {
  return enqueueWrite(async () => {
    const current = await loadMcpServers()
    const next = current.filter((s) => s.id !== id)
    await saveMcpServers(next)
    return next
  })
}
