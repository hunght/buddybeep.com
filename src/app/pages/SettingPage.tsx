import { motion } from 'framer-motion'
import { FC, PropsWithChildren, useCallback, useEffect, useState } from 'react'
import toast, { Toaster } from 'react-hot-toast'
import { useTranslation } from 'react-i18next'
import Browser from 'webextension-polyfill'

import { Input } from '~app/components/Input'
import RadioGroup from '~app/components/RadioGroup'
import Blockquote from '~app/components/Settings/Blockquote'

import ClaudeAPISettings from '~app/components/Settings/ClaudeAPISettings'
import ClaudeOpenRouterSettings from '~app/components/Settings/ClaudeOpenRouterSettings'
import ClaudeWebappSettings from '~app/components/Settings/ClaudeWebappSettings'
import EnabledBotsSettings from '~app/components/Settings/EnabledBotsSettings'
import ShortcutPanel from '~app/components/Settings/ShortcutPanel'

import { debounce } from 'lodash-es'

import { ClaudeMode, UserConfig, getUserConfig, updateUserConfig } from '~services/user-config'
import { getVersion } from '~utils'
import { isAllowedApiHost } from '~utils/security'
import PagePanel from '../components/Page'
import ThemeSettingModal from '~app/components/ThemeSettingModal'
import { LanguageSelection } from './LanguageSelection'
import logger from '~utils/logger'

const ChatBotSettingPanel: FC<PropsWithChildren<{ title: string }>> = (props) => {
  return (
    <div className="flex flex-col gap-1 border border-primary-border px-5 py-4 rounded-lg shadow-sm">
      <p className="font-bold text-md">{props.title}</p>
      {props.children}
    </div>
  )
}

function SettingPage() {
  const { t } = useTranslation()
  const [userConfig, setUserConfig] = useState<UserConfig | undefined>(undefined)
  const [transcriptWidgetVisible, setTranscriptWidgetVisible] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getUserConfig().then((config) => setUserConfig(config))
    chrome.storage.sync.get(['transcriptWidgetVisible'], (result) => {
      setTranscriptWidgetVisible(result.transcriptWidgetVisible === true)
    })
  }, [])

  const save = useCallback(async (config: UserConfig) => {
    setSaving(true)
    let apiHost = config.openaiApiHost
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
    let ollamaHost = config.ollamaHost?.trim()
    if (ollamaHost) {
      ollamaHost = ollamaHost.replace(/\/$/, '')
      if (!isAllowedApiHost(ollamaHost)) {
        toast.error('Invalid Ollama host. Use http://localhost, 127.0.0.1, [::1], or an HTTPS URL.')
        ollamaHost = 'http://localhost:11434'
      }
    } else {
      ollamaHost = 'http://localhost:11434'
    }
    await updateUserConfig({ ...config, openaiApiHost: apiHost, ollamaHost })
    setSaving(false)
    setDirty(false)
    toast.success('Saved')
  }, [])

  const debouncedSave = useCallback(
    debounce((config: UserConfig) => {
      save(config)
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

  const handleTranscriptWidgetToggle = useCallback((isVisible: boolean) => {
    setTranscriptWidgetVisible(isVisible)
    chrome.storage.sync.set({ transcriptWidgetVisible: isVisible })
    toast.success('Saved')
  }, [])

  if (!userConfig) {
    return null
  }

  return (
    <PagePanel title={`${t('Settings')} (v${getVersion()})`}>
      <div className="flex flex-col gap-5 mt-3 mb-10 px-10">
        <div className="flex flex-col gap-2 max-w-[700px]">
          <p className="font-bold text-lg">{t('Chatbots')}</p>
          {import.meta.env.LOCAL_CHAT && (
            <p className="text-sm">
              Claude Code and ChatGPT (Codex) use your Mac’s signed-in command-line apps.
              They receive your message, any included page text and up to five recent exchanges.
            </p>
          )}
          <p className="text-sm">
            ChatGPT (Web), Claude (Web) and Grok each open a separate tab using your signed-in browser account.
            Keep the tab open for follow-ups. Messages may appear in your history on that site.
          </p>
          <EnabledBotsSettings userConfig={userConfig} updateConfigValue={updateConfigValue} />
        </div>
        <div className="flex flex-col gap-5 w-fit max-w-[700px]">
          <ChatBotSettingPanel title="Ollama (Local / OpenAI-Compatible)">
            <div className="flex flex-col gap-2">
              <p className="font-medium text-sm">Host URL</p>
              <Input
                className="w-[400px] dark:bg-gray-800 dark:text-white"
                placeholder="http://localhost:11434"
                value={userConfig.ollamaHost}
                onChange={(e) => updateConfigValue({ ollamaHost: e.currentTarget.value })}
              />
              <p className="font-medium text-sm mt-1">Model</p>
              <Input
                className="w-[400px] dark:bg-gray-800 dark:text-white"
                placeholder="llama3.2"
                value={userConfig.ollamaModel}
                onChange={(e) => updateConfigValue({ ollamaModel: e.currentTarget.value })}
              />
              <Blockquote className="mt-1">
                Works with Ollama, LM Studio, or llama.cpp servers. Start Ollama with{' '}
                <code>OLLAMA_ORIGINS=chrome-extension://*</code> so Chrome allows local requests.
              </Blockquote>
            </div>
          </ChatBotSettingPanel>

          <ChatBotSettingPanel title="Gemini Pro">
            <div className="flex flex-col gap-1">
              <p className="font-medium text-sm">
                API Key (
                <a
                  href="https://makersuite.google.com/app/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline"
                >
                  how to create key
                </a>
                )
              </p>
              <Input
                className="w-[400px] dark:bg-gray-800 dark:text-white"
                placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                value={userConfig.geminiApiKey}
                onChange={(e) => updateConfigValue({ geminiApiKey: e.currentTarget.value })}
                type="password"
              />
              <Blockquote className="mt-1">{t('Your keys are stored locally')}</Blockquote>
            </div>
          </ChatBotSettingPanel>

          <ChatBotSettingPanel title="Claude (Configured)">
            <RadioGroup
              options={Object.entries(ClaudeMode).map(([k, v]) => ({ label: `${k} ${t('Mode')}`, value: v }))}
              value={userConfig.claudeMode}
              onChange={(v) => updateConfigValue({ claudeMode: v as ClaudeMode })}
            />
            {userConfig.claudeMode === ClaudeMode.API ? (
              <ClaudeAPISettings userConfig={userConfig} updateConfigValue={updateConfigValue} />
            ) : userConfig.claudeMode === ClaudeMode.Webapp ? (
              <ClaudeWebappSettings userConfig={userConfig} updateConfigValue={updateConfigValue} />
            ) : (
              <ClaudeOpenRouterSettings userConfig={userConfig} updateConfigValue={updateConfigValue} />
            )}
          </ChatBotSettingPanel>
        </div>
        <div className="flex flex-col gap-2 max-w-[700px]">
          <p className="font-bold text-lg">{t('YouTube Transcript Widget')}</p>
          <div className="flex items-center">
            <input
              type="checkbox"
              id="transcriptWidgetToggle"
              checked={transcriptWidgetVisible}
              onChange={(e) => handleTranscriptWidgetToggle(e.target.checked)}
              className="mr-2"
            />
            <label htmlFor="transcriptWidgetToggle">Show injected YouTube transcript widget (opt-in)</label>
          </div>
          <p className="text-xs opacity-70">
            Off by default to keep YouTube clean. You can still pull transcripts on demand using Side Panel → Grab Page / YT.
          </p>
        </div>
        <ShortcutPanel />
        <div className="w-[300px]">
          <p className="font-bold text-lg mb-3">{t('Language')}</p>
          <LanguageSelection />
        </div>
        <ThemeSettingModal />
      </div>
      {(dirty || saving) && (
        <motion.div
          className="sticky bottom-0 w-full bg-primary-background border-t-2 border-primary-border px-5 py-4 drop-shadow flex flex-row items-center justify-center"
          initial={{ y: 100 }}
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
