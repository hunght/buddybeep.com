import { motion } from 'framer-motion'
import { debounce } from 'lodash-es'
import { FC, useCallback, useEffect, useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import { FiChevronDown, FiDownload, FiShield, FiTrash2 } from 'react-icons/fi'
import Browser from 'webextension-polyfill'

import { Input } from '~app/components/Input'
import PagePanel from '~app/components/Page'
import Blockquote from '~app/components/Settings/Blockquote'
import EnabledBotsSettings from '~app/components/Settings/EnabledBotsSettings'
import McpServersSettings from '~app/components/Settings/McpServersSettings'
import ShortcutPanel from '~app/components/Settings/ShortcutPanel'
import ThemeSettingModal from '~app/components/ThemeSettingModal'
import DiagnosticsPage from '~app/pages/DiagnosticsPage'
import { getGrantedOrigins, revokeOriginPermission } from '~app/utils/permissions'
import { exportLocalDataJson, wipeAllLocalData } from '~services/prompts'
import { getUserConfig, updateUserConfig, UserConfig } from '~services/user-config'
import { getVersion } from '~utils'
import logger from '~utils/logger'
import { isAllowedApiHost } from '~utils/security'
import { cx } from '~/utils'
import { LanguageSelection } from './LanguageSelection'

type SettingsTab = 'models' | 'mcp' | 'privacy' | 'diagnostics'

const CollapsibleCard: FC<{ title: string; subtitle: string; children: React.ReactNode }> = ({
  title,
  subtitle,
  children,
}) => (
  <details className="group border border-primary-border rounded-xl bg-white/70 dark:bg-white/[0.03] overflow-hidden">
    <summary className="px-5 py-3.5 cursor-pointer list-none flex items-center justify-between gap-2 select-none hover:bg-secondary/50">
      <div>
        <p className="font-semibold text-sm text-primary-text">{title}</p>
        <p className="text-xs text-secondary-text">{subtitle}</p>
      </div>
      <FiChevronDown
        size={16}
        className="text-secondary-text shrink-0 group-open:rotate-180 transition-transform"
      />
    </summary>
    <div className="px-5 pb-4 pt-2 border-t border-primary-border">{children}</div>
  </details>
)

function SettingPage() {
  const { t } = useTranslation()
  const [tab, setTab] = useState<SettingsTab>('models')
  const [userConfig, setUserConfig] = useState<UserConfig | undefined>(undefined)
  const [grantedOrigins, setGrantedOrigins] = useState<string[]>([])
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const refreshPermissions = useCallback(async () => {
    setGrantedOrigins(await getGrantedOrigins())
  }, [])

  useEffect(() => {
    void getUserConfig().then((config) => setUserConfig(config))
    void refreshPermissions()
  }, [refreshPermissions])

  const save = useCallback(async (config: UserConfig) => {
    setSaving(true)
    let apiHost: string | undefined = config.openaiApiHost
    if (apiHost) {
      apiHost = apiHost.replace(/\/$/, '')
      if (!apiHost.startsWith('http')) {
        apiHost = 'https://' + apiHost
      }
      if (!isAllowedApiHost(apiHost)) {
        toast.error('Invalid OpenAI API host. Use an HTTPS URL or localhost.')
        apiHost = undefined
      } else {
        try {
          await Browser.permissions.request({ origins: [apiHost + '/'] })
        } catch (e) {
          logger.error('[SettingPage][save]', e)
        }
      }
    } else {
      apiHost = undefined
    }
    await updateUserConfig({ ...config, openaiApiHost: apiHost })
    setSaving(false)
    setDirty(false)
    toast.success('Saved')
  }, [])

  const debouncedSave = useCallback(
    debounce((config: UserConfig) => {
      void save(config)
    }, 800),
    [save],
  )

  const updateConfigValue = useCallback(
    (update: Partial<UserConfig>) => {
      setDirty(true)
      setUserConfig((prevConfig) => {
        const newConfig = { ...prevConfig!, ...update }
        debouncedSave(newConfig)
        return newConfig
      })
    },
    [debouncedSave],
  )

  const handleExportData = useCallback(async () => {
    const json = await exportLocalDataJson()
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `buddybeep-local-backup-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast.success('Exported local backup')
  }, [])

  const handleWipeData = useCallback(async () => {
    if (!window.confirm('Wipe all BuddyBeep local settings, custom prompts, and chat history?')) return
    await wipeAllLocalData()
    toast.success('Local storage cleared')
    window.location.reload()
  }, [])

  if (!userConfig) return null

  return (
    <PagePanel title={`${t('Settings')} (v${getVersion()})`}>
      <div className="flex flex-col gap-5 px-8 py-5 max-w-3xl">
        {/* Tabs */}
        <div role="tablist" aria-label="Settings sections" className="inline-flex rounded-xl bg-secondary p-1 w-fit">
          {([
            ['models', 'Models'],
            ['mcp', 'MCP Servers'],
            ['privacy', 'Privacy & Data'],
            ['diagnostics', 'Live Diagnostics'],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => {
                setTab(id)
                if (id === 'privacy') void refreshPermissions()
              }}
              className={cx(
                'px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors',
                tab === id ? 'bg-primary-background text-primary-text shadow-sm' : 'text-secondary-text hover:text-primary-text',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {tab === 'models' && (
          <div className="flex flex-col gap-5">
            <section className="flex flex-col gap-2">
              <p className="font-bold text-lg">{t('Chatbots')}</p>
              <p className="text-xs text-secondary-text leading-relaxed">
                ChatGPT, Claude, Gemini, and Grok use your signed-in Chrome sessions directly — zero second subscription, zero third-party proxy.
              </p>
              <EnabledBotsSettings userConfig={userConfig} updateConfigValue={updateConfigValue} />
            </section>

            {/* Progressive disclosure for advanced/BYOK/local configs */}
            <div className="flex flex-col gap-3">
              <CollapsibleCard title="BYOK API Keys — Gemini Pro" subtitle="Optional direct Google AI API key (stored locally)">
                <div className="flex flex-col gap-1">
                  <p className="font-medium text-xs">
                    API Key (
                    <a
                      href="https://makersuite.google.com/app/apikey"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline"
                    >
                      get key
                    </a>
                    )
                  </p>
                  <Input
                    className="w-full max-w-[400px] dark:bg-gray-800 dark:text-white"
                    placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    value={userConfig.geminiApiKey}
                    onChange={(e) => updateConfigValue({ geminiApiKey: e.currentTarget.value })}
                    type="password"
                  />
                  <Blockquote className="mt-1">{t('Your keys are stored locally')}</Blockquote>
                </div>
              </CollapsibleCard>

              {import.meta.env.LOCAL_CHAT && (
                <CollapsibleCard title="macOS Local CLI Helper" subtitle="Claude Code & ChatGPT (Codex) via native messaging">
                  <p className="text-xs text-secondary-text leading-relaxed">
                    Uses your Mac’s signed-in command-line apps inside an isolated temporary directory with shell tools disabled. Run <code>node native/install.mjs</code> to update registration.
                  </p>
                </CollapsibleCard>
              )}
            </div>
          </div>
        )}

        {tab === 'mcp' && <McpServersSettings />}

        {tab === 'privacy' && (
          <div className="flex flex-col gap-5">
            <section className="rounded-xl border border-primary-border p-4 bg-white/70 dark:bg-white/[0.03] flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <FiShield size={15} />
                <h2 className="font-semibold text-sm">Inspect &amp; Revoke Site Permissions</h2>
              </div>
              <p className="text-xs text-secondary-text">
                BuddyBeep uses zero telemetry, zero cloud accounts, and zero auto-injected content scripts. Host access is granted only when you enable a model.
              </p>
              {grantedOrigins.length ? (
                <ul className="divide-y divide-primary-border rounded-lg border border-primary-border overflow-hidden">
                  {grantedOrigins.map((origin) => (
                    <li key={origin} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <code className="truncate text-primary-text">{origin}</code>
                      <button
                        type="button"
                        onClick={() => {
                          void revokeOriginPermission(origin).then(() => refreshPermissions())
                        }}
                        className="px-2.5 py-1 rounded-lg bg-secondary hover:opacity-80 text-primary-text font-medium shrink-0"
                      >
                        Revoke
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-secondary-text italic">No optional host permissions granted.</p>
              )}
            </section>

            <section className="rounded-xl border border-primary-border p-4 bg-white/70 dark:bg-white/[0.03] flex flex-col gap-3">
              <h2 className="font-semibold text-sm">Local Storage Controls</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void handleExportData()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-secondary hover:opacity-85 text-xs font-medium"
                >
                  <FiDownload size={13} /> Export local data (.json)
                </button>
                <button
                  type="button"
                  onClick={() => void handleWipeData()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/40 text-red-700 dark:text-red-400 hover:bg-red-500/10 text-xs font-medium"
                >
                  <FiTrash2 size={13} /> Wipe all local storage
                </button>
              </div>
            </section>

            <section className="rounded-xl border border-primary-border p-4 bg-white/70 dark:bg-white/[0.03] flex flex-col gap-4">
              <ShortcutPanel />
              <div className="w-[260px]">
                <p className="font-semibold text-sm mb-2">{t('Language')}</p>
                <LanguageSelection />
              </div>
              <ThemeSettingModal />
            </section>
          </div>
        )}

        {tab === 'diagnostics' && (
          <div className="-mx-8 -mb-5">
            <DiagnosticsPage />
          </div>
        )}
      </div>

      {(dirty || saving) && (
        <motion.div
          className="sticky bottom-0 w-full bg-primary-background border-t border-primary-border px-5 py-3 flex flex-row items-center justify-center text-xs"
          initial={{ y: 60 }}
          animate={{ y: 0 }}
          transition={{ type: 'tween', ease: 'easeInOut' }}
        >
          {saving ? <p>{t('Saving...')}</p> : <p>{t('Changes will be saved automatically')}</p>}
        </motion.div>
      )}
      <Toaster position="bottom-center" />
    </PagePanel>
  )
}

export default SettingPage
