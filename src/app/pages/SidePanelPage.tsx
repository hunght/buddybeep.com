import { useAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Browser from 'webextension-polyfill'

import logo from '~/assets/logo-48.png'
import guildeWebContent from '~/assets/screen/guilde-web-content.png'
import { cx } from '~/utils'
import { buildHandoffPrompt } from '~utils/handoff'
import { BotId } from '~app/bots'
import BattlePanel from '~app/components/Battle/BattlePanel'
import Button from '~app/components/Button'
import ChatMessageInput from '~app/components/Chat/ChatMessageInput'
import ChatMessageList from '~app/components/Chat/ChatMessageList'
import ChatbotName from '~app/components/Chat/ChatbotName'
import Dialog from '~app/components/Dialog'
import { PrimaryButton } from '~app/components/PrimaryButton'
import MenuDropDown from '~app/components/side-panel/MenuDropDown'
import { CHATBOTS } from '~app/consts'
import { ConversationContext, ConversationContextValue } from '~app/context'
import { useChat } from '~app/hooks/use-chat'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { sidePanelBotAtom, sidePanelSummaryAtom } from '~app/state/sidePanelAtom'
import { buildPromptWithLang } from '~app/utils/lang'
import { getLinkFromSummaryObject } from '~app/utils/summary'
import { captureActiveTabScreenshot, grabActiveTabContext, GrabbedTabContext } from '~app/utils/tab-context'

function SidePanelPage() {
  const [tab, setTab] = useState<'chat' | 'battle'>('chat')
  const { t } = useTranslation()
  const [botId, setBotId] = useAtom(sidePanelBotAtom)
  const [summaryText, setSummaryText] = useAtom(sidePanelSummaryAtom)
  const [pendingHandoff, setPendingHandoff] = useAtom(pendingHandoffAtom)
  const [openSummaryModal, setOpenSummaryModal] = useState(false)
  const [grabbingContext, setGrabbingContext] = useState(false)
  const [context, setContext] = useState<GrabbedTabContext | null>(null)
  const [capturing, setCapturing] = useState(false)
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const enabledBots = useEnabledBots()
  const botInfo = CHATBOTS[botId] ?? CHATBOTS.gemini
  const agentType = summaryText?.type
  const agentId = useMemo(() => {
    if (agentType === 'writing-assistant') {
      return null
    }
    return agentType ?? null
  }, [agentType])

  useEffect(() => {
    if (summaryText) {
      return
    }
    const loadSummaryTextFromLocalStorage = async () => {
      try {
        const storedSummaryText = await Browser.storage.local.get('sidePanelSummaryAtom')
        if (storedSummaryText.sidePanelSummaryAtom) {
          setSummaryText(storedSummaryText.sidePanelSummaryAtom)
          await Browser.storage.local.set({ sidePanelSummaryAtom: null })
        }
      } catch (error) {
        console.error('Error loading summary text from local storage:', error)
      }
    }

    loadSummaryTextFromLocalStorage()
  }, [])

  const chat = useChat(botId, agentId)

  useEffect(() => {
    if (pendingHandoff && pendingHandoff.targetBotId === botId && !chat.generating) {
      const prompt = pendingHandoff.prompt
      setPendingHandoff(null)
      chat.sendMessage(prompt)
    }
  }, [botId, chat, pendingHandoff, setPendingHandoff])

  const onSubmit = useCallback(
    async (input: string) => {
      const prompt = context
        ? `Context from ${context.kind === 'youtube' ? 'YouTube transcript' : 'webpage'} (${context.title}):\n\n${context.text}\n\n---\n\n${input}`
        : input
      const image = screenshot ?? undefined
      setContext(null)
      setScreenshot(null)
      chat.sendMessage(prompt, image)
    },
    [chat, context, screenshot],
  )

  useEffect(() => {
    if (!summaryText?.type || summaryText?.content === null || chat.generating) {
      return
    }

    if (
      summaryText.type === 'explain-a-concept' ||
      summaryText.type === 'summary-web-content' ||
      summaryText.type === 'summary-youtube-videos'
    ) {
      setTab('chat')
      if (chat.agentId === 'explain-a-concept') {
        const content = `As language teacher. Explain this: ${buildPromptWithLang(summaryText.content)}. Make it fun, simple and engaging! Don't repeat my question.`
        chat.sendMessage(content, undefined, {
          link: getLinkFromSummaryObject(summaryText),
          title: summaryText.content,
        })
        setSummaryText((prev) => (!prev ? null : { ...prev, content: null }))
        return
      }
      const content = buildPromptWithLang(summaryText.content)
      chat.sendMessage(content, undefined, {
        link: getLinkFromSummaryObject(summaryText),
        title: summaryText.title,
      })
      setSummaryText((prev) => (!prev ? null : { ...prev, content: null }))
    }
  }, [summaryText?.content, chat.generating, summaryText?.type, chat.agentId, summaryText, chat, setSummaryText])

  const resetConversation = useCallback(() => {
    if (!chat.generating) {
      chat.resetConversation()
    }
  }, [chat])

  const contextValue: ConversationContextValue = useMemo(() => {
    return {
      reset: resetConversation,
    }
  }, [resetConversation])

  const openMainApp = () => {
    chrome.runtime.sendMessage({
      action: 'openMainApp',
      agentId,
      botId,
    })
  }

  const handleGrabContext = useCallback(async () => {
    setGrabbingContext(true)
    try {
      const grabbed = await grabActiveTabContext()
      if (grabbed) setContext(grabbed)
    } catch (error) {
      console.error('Failed to grab context:', error)
    } finally {
      setGrabbingContext(false)
    }
  }, [])

  const handleScreenshot = useCallback(async () => {
    setCapturing(true)
    try {
      const file = await captureActiveTabScreenshot()
      setScreenshot(file)
    } catch (error) {
      console.error('Failed to capture screenshot:', error)
    } finally {
      setCapturing(false)
    }
  }, [])

  const otherBots = useMemo(
    () => enabledBots.filter(({ botId: id }) => id !== botId),
    [enabledBots, botId],
  )
  const hasUsableMessages = chat.messages.some((m) => !!m.text?.trim() && !m.error)

  const handleContinueIn = useCallback(
    (targetBotId: BotId) => {
      const prompt = buildHandoffPrompt(botInfo.name, chat.messages)
      if (!prompt) return
      setPendingHandoff({ targetBotId, prompt })
      setBotId(targetBotId)
    },
    [botInfo.name, chat.messages, setBotId, setPendingHandoff],
  )

  return (
    <ConversationContext.Provider value={contextValue}>
      <div className="flex flex-col overflow-hidden bg-primary-background h-full">
        <div className="border-b border-solid border-primary-border flex flex-row items-center justify-between gap-2 pt-3 pb-2 mx-3">
          <div className="flex flex-row items-center gap-1">
            <img src={logo} className="w-[30px] cursor-pointer" onClick={openMainApp} />
          </div>
          <span className="isolate inline-flex rounded-md shadow-sm">
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={cx(
                'relative inline-flex items-center rounded-tl-2xl bg-white px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-10',
                tab === 'chat'
                  ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                  : 'ring-1 ring-inset ring-gray-300 bg-white text-gray-900 hover:bg-gray-50',
              )}
            >
              {t('Chat')}
            </button>
            <button
              onClick={() => setTab('battle')}
              type="button"
              className={cx(
                'relative -ml-px inline-flex items-center px-3 py-2 text-sm font-semibold text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-10 rounded-tr-2xl',
                tab === 'battle'
                  ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                  : 'ring-1 ring-inset ring-gray-300 bg-white text-gray-900 hover:bg-gray-50',
              )}
            >
              Compare
            </button>
          </span>

          <div className="flex flex-row items-center gap-2">
            <img src={botInfo.avatar} className="w-4 h-4 object-contain rounded-full" />
            <div>
              <ChatbotName botId={botId} name={botInfo.name} onSwitchBot={setBotId} />
            </div>
          </div>

          <div className="flex flex-row items-center gap-3">
            <MenuDropDown onExpand={openMainApp} clearHistory={resetConversation} />
          </div>
        </div>
        {tab === 'chat' ? (
          <>
            <ChatMessageList
              onClick={(prompt) => {
                chat.sendMessage(prompt)
              }}
              avatar={null}
              botId={botId}
              messages={chat.messages}
              className="mx-3"
            />
            <Dialog
              title={t('Summarize Web')}
              open={openSummaryModal}
              onClose={() => {
                setOpenSummaryModal(false)
              }}
              className="w-full mx-1 "
            >
              <img src={guildeWebContent} className="w-full  " />
            </Dialog>
            <div className="flex flex-col mx-3 my-3 gap-2">
              <hr className="grow border-primary-border" />
              {context && (
                <div className="flex items-center justify-between gap-2 text-xs text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-400 rounded-lg px-3 py-1.5">
                  <span className="truncate">
                    {context.kind === 'youtube' ? 'YT transcript' : 'Page'}: {context.title} ({context.text.length} chars)
                  </span>
                  <button
                    type="button"
                    className="font-bold opacity-70 hover:opacity-100"
                    onClick={() => setContext(null)}
                  >
                    ×
                  </button>
                </div>
              )}
              {screenshot && (
                <div className="flex items-center justify-between gap-2 text-xs text-blue-700 bg-blue-50 dark:bg-blue-900/20 dark:text-blue-400 rounded-lg px-3 py-1.5">
                  <span className="truncate">Screenshot attached ({Math.round(screenshot.size / 1024)} KB)</span>
                  <button
                    type="button"
                    className="font-bold opacity-70 hover:opacity-100"
                    onClick={() => setScreenshot(null)}
                  >
                    ×
                  </button>
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                <PrimaryButton
                  title={grabbingContext ? 'Grabbing...' : 'Grab Page / YT'}
                  onClick={handleGrabContext}
                  disabled={grabbingContext}
                />
                {chat.bot.supportsImageInput && (
                  <PrimaryButton
                    title={capturing ? 'Capturing...' : 'Screenshot'}
                    onClick={handleScreenshot}
                    disabled={capturing}
                  />
                )}
                <PrimaryButton
                  title={t('Summarize Web')}
                  onClick={async () => {
                    chrome.tabs.query({ active: true, currentWindow: true }, async ([activeTab]) => {
                      if (!activeTab?.id) return
                      try {
                        const result = await chrome.tabs.sendMessage(activeTab.id, { type: 'mountApp' })
                        if (result && result.type !== 'mounted') {
                          setOpenSummaryModal(true)
                        }
                      } catch {
                        setOpenSummaryModal(true)
                      }
                    })
                  }}
                />
                {hasUsableMessages && !chat.generating && otherBots.length > 0 && (
                  <select
                    aria-label="Continue in another model"
                    defaultValue=""
                    className="ml-auto text-xs rounded-md bg-secondary text-primary-text border border-primary-border px-2 py-1 outline-none cursor-pointer"
                    onChange={(e) => {
                      const target = e.target.value as BotId
                      e.target.value = ''
                      if (target) handleContinueIn(target)
                    }}
                  >
                    <option value="">Continue in…</option>
                    {otherBots.map(({ botId: id, bot }) => (
                      <option key={id} value={id}>
                        {bot.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <ChatMessageInput
                mode="compact"
                disabled={chat.generating}
                autoFocus={true}
                placeholder={t('Ask me anything...')}
                onSubmit={onSubmit}
                actionButton={
                  chat.generating ? (
                    <Button text={t('Stop')} color="flat" size="small" onClick={chat.stopGenerating} />
                  ) : (
                    <Button text={t('Send')} color="primary" type="submit" size="normal" className="text-lg" />
                  )
                }
              />
            </div>
          </>
        ) : (
          <BattlePanel />
        )}
      </div>
    </ConversationContext.Provider>
  )
}

export default SidePanelPage
