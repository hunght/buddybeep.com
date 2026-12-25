import { FC, useCallback, useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { FiPlus, FiRefreshCw, FiServer, FiShield, FiTrash2 } from 'react-icons/fi'
import { requestHostPermission } from '~app/utils/permissions'
import { loadMcpServers, removeMcpServer, upsertMcpServer } from '~services/mcp-servers'
import { uuid } from '~utils'
import { discoverMcpServerTools, McpServerConfig, normalizeMcpServerUrl } from '~utils/mcp-client'

const McpServersSettings: FC = () => {
  const [servers, setServers] = useState<McpServerConfig[]>([])
  const [name, setName] = useState('')
  const [url, setUrl] = useState('')
  const [bearerToken, setBearerToken] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)

  useEffect(() => {
    void loadMcpServers().then(setServers)
  }, [])

  const handleAdd = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault()
      const cleanName = name.trim()
      if (!cleanName) {
        toast.error('Enter a server name.')
        return
      }
      const checked = normalizeMcpServerUrl(url)
      if (!checked.ok) {
        toast.error(checked.error)
        return
      }
      setAdding(true)
      try {
        if (checked.isLocal) {
          await requestHostPermission(checked.originPattern).catch(() => false)
        }
        const discovered = await discoverMcpServerTools({
          name: cleanName,
          url: checked.url,
          bearerToken: bearerToken.trim() || undefined,
        })
        const nextServer: McpServerConfig = {
          id: uuid(),
          name: cleanName,
          url: checked.url,
          enabled: true,
          ...(bearerToken.trim() ? { bearerToken: bearerToken.trim() } : {}),
          tools: discovered.tools,
          rawToolNames: discovered.rawNames,
          lastSyncedAt: new Date().toISOString(),
        }
        const nextList = await upsertMcpServer(nextServer)
        setServers(nextList)
        setName('')
        setUrl('')
        setBearerToken('')
        toast.success(`Connected ${cleanName} (${discovered.tools.length} tool${discovered.tools.length === 1 ? '' : 's'})`)
      } catch (err: unknown) {
        const message = (err as Error)?.message || 'Could not reach MCP server.'
        toast.error(message)
      } finally {
        setAdding(false)
      }
    },
    [bearerToken, name, url],
  )

  const handleSync = useCallback(async (server: McpServerConfig) => {
    setBusyId(server.id)
    try {
      const checked = normalizeMcpServerUrl(server.url)
      if (checked.ok && checked.isLocal) {
        await requestHostPermission(checked.originPattern).catch(() => false)
      }
      const discovered = await discoverMcpServerTools(server)
      const updated: McpServerConfig = {
        ...server,
        tools: discovered.tools,
        rawToolNames: discovered.rawNames,
        lastSyncedAt: new Date().toISOString(),
        lastError: undefined,
      }
      setServers(await upsertMcpServer(updated))
      toast.success(`Synced ${discovered.tools.length} tool${discovered.tools.length === 1 ? '' : 's'} from ${server.name}`)
    } catch (err: unknown) {
      const message = (err as Error)?.message || 'Sync failed.'
      const updated: McpServerConfig = { ...server, lastError: message }
      setServers(await upsertMcpServer(updated))
      toast.error(message)
    } finally {
      setBusyId(null)
    }
  }, [])

  const handleToggle = useCallback(async (server: McpServerConfig) => {
    setServers(await upsertMcpServer({ ...server, enabled: !server.enabled }))
  }, [])

  const handleRemove = useCallback(async (id: string) => {
    setServers(await removeMcpServer(id))
  }, [])

  return (
    <div className="flex flex-col gap-5">
      <div className="rounded-xl border border-primary-border p-4 bg-white/70 dark:bg-white/[0.03] flex items-start gap-2.5 text-xs">
        <FiShield size={15} className="text-primary-blue shrink-0 mt-0.5" />
        <p className="text-secondary-text leading-relaxed">
          MCP endpoints and tokens stay strictly in <code className="font-mono">chrome.storage.local</code>.
          Every external MCP tool call requires your 1-click approval inside <strong>Group Chat</strong> before running.
        </p>
      </div>

      {/* Add Server Form */}
      <form
        onSubmit={(e) => void handleAdd(e)}
        className="rounded-xl border border-primary-border p-4 bg-white/70 dark:bg-white/[0.03] flex flex-col gap-3"
      >
        <div className="flex items-center gap-2">
          <FiServer size={14} className="text-primary-blue" />
          <h2 className="font-semibold text-sm text-primary-text">Add Streamable HTTP / JSON-RPC MCP Server</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <input
            type="text"
            aria-label="MCP server name"
            placeholder="Server name (e.g. Demo)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="rounded-lg border border-primary-border bg-white dark:bg-white/[0.06] px-3 py-2 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
          />
          <input
            type="password"
            aria-label="MCP bearer token"
            placeholder="Bearer token (optional)"
            value={bearerToken}
            onChange={(e) => setBearerToken(e.target.value)}
            className="rounded-lg border border-primary-border bg-white dark:bg-white/[0.06] px-3 py-2 text-xs text-primary-text focus:outline-none focus:border-primary-blue"
          />
        </div>

        <input
          type="text"
          aria-label="MCP server URL"
          placeholder="https://mcp.example.com/mcp or http://127.0.0.1:8787/mcp"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          className="rounded-lg border border-primary-border bg-white dark:bg-white/[0.06] px-3 py-2 text-xs font-mono text-primary-text focus:outline-none focus:border-primary-blue"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={adding}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary-blue text-white text-xs font-medium hover:opacity-90 disabled:opacity-50"
          >
            <FiPlus size={13} />
            {adding ? 'Syncing…' : 'Add & Sync Tools'}
          </button>
        </div>
      </form>

      {/* Server List */}
      <section className="flex flex-col gap-2.5">
        <h2 className="font-semibold text-sm text-primary-text">Connected Servers ({servers.length})</h2>
        {servers.length === 0 ? (
          <div className="rounded-xl border border-dashed border-primary-border p-5 text-center text-xs text-secondary-text">
            No MCP servers configured yet. Built-in Room Tools (<code className="font-mono">ask_participant</code>, <code className="font-mono">handoff_to</code>, Scratchpad, web search, tab/screenshot) work out of the box.
          </div>
        ) : (
          servers.map((server) => (
            <div
              key={server.id}
              className="rounded-xl border border-primary-border bg-white/80 dark:bg-white/[0.04] p-3.5 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <label className="inline-flex items-center gap-2 min-w-0 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={server.enabled}
                    onChange={() => void handleToggle(server)}
                    className="rounded border-primary-border text-primary-blue focus:ring-primary-blue"
                  />
                  <span className="font-semibold text-xs text-primary-text truncate">{server.name}</span>
                  <span className="px-2 py-0.5 rounded-full bg-secondary text-[10px] font-semibold text-secondary-text tabular-nums">
                    {server.tools.length} {server.tools.length === 1 ? 'tool' : 'tools'}
                  </span>
                </label>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={busyId === server.id}
                    onClick={() => void handleSync(server)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-primary-border text-[11px] font-medium text-primary-text hover:bg-secondary disabled:opacity-50"
                  >
                    <FiRefreshCw size={11} />
                    Sync
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${server.name}`}
                    onClick={() => void handleRemove(server.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-rose-500/30 text-[11px] font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/10"
                  >
                    <FiTrash2 size={11} />
                    Remove
                  </button>
                </div>
              </div>

              <code className="text-[11px] text-secondary-text truncate">{server.url}</code>

              {server.lastError && (
                <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-500/10 border border-rose-500/20 rounded-lg px-2.5 py-1.5">
                  {server.lastError}
                </div>
              )}

              {server.tools.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {server.tools.map((t) => (
                    <span
                      key={t.name}
                      title={t.description}
                      className="px-2 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.08] font-mono text-[10px] text-primary-text"
                    >
                      {t.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  )
}

export default McpServersSettings
