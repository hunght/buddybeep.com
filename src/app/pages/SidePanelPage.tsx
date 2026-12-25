import { useAtom } from 'jotai'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiChevronDown, FiMaximize2, FiPlusSquare, FiShield } from 'react-icons/fi'
import Browser from 'webextension-polyfill'

import { BotId } from '~app/bots'
import BattlePanel from '~app/components/Battle/BattlePanel'
import Button from '~app/components/Button'
import ChatMessageInput from '~app/components/Chat/ChatMessageInput'
import ChatMessageList from '~app/components/Chat/ChatMessageList'
import CommandPalette, { CommandItem } from '~app/components/CommandPalette'
import GroupChatPanel from '~app/components/GroupChat/GroupChatPanel'
import HistoryDialog from '~app/components/History/Dialog'
import ShareDialog from '~app/components/Share/Dialog'
import SwitchBotDropdown from '~app/components/SwitchBotDropdown'
import MenuDropDown from '~app/components/side-panel/MenuDropDown'
import { CHATBOTS } from '~app/consts'
import { ConversationContext, ConversationContextValue } from '~app/context'
import { useChat } from '~app/hooks/use-chat'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { useGroupChat } from '~app/hooks/use-group-chat'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { sidePanelBotAtom, sidePanelSummaryAtom } from '~app/state/sidePanelAtom'
import { buildPromptWithLang } from '~app/utils/lang'
import { hasHostPermission, PROVIDER_PERMISSION_INFO, requestHostPermission } from '~app/utils/permissions'
import { getLinkFromSummaryObject } from '~app/utils/summary'
import {
  ActiveTabMeta,
  captureActiveTabScreenshot,
  getActiveTabMeta,
  grabActiveTabContext,
  GrabbedTabContext,
} from '~app/utils/tab-context'
import { buildHandoffPrompt } from '~utils/handoff'

function SidePanelPage() {
  const [tab, setTab] = useState<'chat' | 'compare' | 'group'>('chat')
  const groupChat = useGroupChat()
  const [botId, setBotId] = useAtom(sidePanelBotAtom)
  const activeBotId: BotId = botId in CHATBOTS ? botId : 'gemini'
  const [summaryText, setSummaryText] = useAtom(sidePanelSummaryAtom)
  const [pendingHandoff, setPendingHandoff] = useAtom(pendingHandoffAtom)
  const [context, setContext] = useState<GrabbedTabContext | null>(null)
  const [screenshot, setScreenshot] = useState<File | null>(null)
  const [tabMeta, setTabMeta] = useState<ActiveTabMeta | null>(null)
  const [showShareDialog, setShowShareDialog] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showPalette, setShowPalette] = useState(false)
  const [slashTriggerNonce, setSlashTriggerNonce] = useState(0)
  const [needsPermission, setNeedsPermission] = useState(false)

  const enabledBots = useEnabledBots()
  const botInfo = CHATBOTS[activeBotId]
  const permissionInfo = PROVIDER_PERMISSION_INFO[activeBotId]
  const agentType = summaryText?.type
  const agentId = useMemo(() => (agentType === 'writing-assistant' ? null : agentType ?? null), [agentType])

  useEffect(() => {
    void getActiveTabMeta().then(setTabMeta)
  }, [tab, activeBotId])

  useEffect(() => {
    if (!permissionInfo) {
      setNeedsPermission(false)
      return
    }
    let active = true
    void hasHostPermission(permissionInfo.origin).then((granted) => {
      if (active) setNeedsPermission(!granted)
    })
    return () => {
      active = false
    }
  }, [permissionInfo])

  useEffect(() => {
    if (summaryText) return
    const loadStored = async () => {
      try {
        const stored = await Browser.storage.local.get('sidePanelSummaryAtom')
        if (stored.sidePanelSummaryAtom) {
          setSummaryText(stored.sidePanelSummaryAtom)
          await Browser.storage.local.set({ sidePanelSummaryAtom: null })
        }
      } catch {
        // Ignore storage read error
      }
    }
    void loadStored()
  }, [setSummaryText, summaryText])

  const chat = useChat(activeBotId, agentId)

  useEffect(() => {
    if (pendingHandoff && pendingHandoff.targetBotId === activeBotId && !chat.generating) {
      const prompt = pendingHandoff.prompt
      setPendingHandoff(null)
      setTab('chat')
      void chat.sendMessage(prompt)
    }
  }, [activeBotId, chat, pendingHandoff, setPendingHandoff])

  const onSubmit = useCallback(
    async (input: string, image?: File) => {
      const prompt = context
        ? `Context from ${context.kind === 'youtube' ? 'YouTube transcript' : 'webpage'} (${context.title}):\n\n${context.text}\n\n---\n\n${input}`
        : input
      const attached = image ?? screenshot ?? undefined
      setContext(null)
      setScreenshot(null)
      await chat.sendMessage(prompt, attached)
    },
    [chat, context, screenshot],
  )

  useEffect(() => {
    if (!summaryText?.type || summaryText?.content === null || chat.generating) return
    if (
      summaryText.type === 'explain-a-concept' ||
      summaryText.type === 'summary-web-content' ||
      summaryText.type === 'summary-youtube-videos'
    ) {
      setTab('chat')
      if (chat.agentId === 'explain-a-concept') {
        const content = `As language teacher. Explain this: ${buildPromptWithLang(summaryText.content)}. Make it fun, simple and engaging! Don't repeat my question.`
        void chat.sendMessage(content, undefined, {
          link: getLinkFromSummaryObject(summaryText),
          title: summaryText.content,
        })
      } else {
        void chat.sendMessage(buildPromptWithLang(summaryText.content), undefined, {
          link: getLinkFromSummaryObject(summaryText),
          title: summaryText.title,
        })
      }
      setSummaryText((prev) => (!prev ? null : { ...prev, content: null }))
    }
  }, [chat, setSummaryText, summaryText])

  const resetConversation = useCallback(() => {
    if (!chat.generating) {
      chat.resetConversation()
      setContext(null)
      setScreenshot(null)
    }
  }, [chat])

  const contextValue: ConversationContextValue = useMemo(() => ({ reset: resetConversation }), [resetConversation])

  const openMainApp = useCallback(
    (path?: string) => {
      chrome.runtime.sendMessage({
        action: 'openMainApp',
        agentId: path ? undefined : agentId,
        botId: path ? undefined : activeBotId,
        path,
      })
    },
    [activeBotId, agentId],
  )

  const handleGrabContext = useCallback(async (kind?: 'page' | 'youtube') => {
    try {
      const grabbed = await grabActiveTabContext(kind)
      if (grabbed) setContext(grabbed)
      return grabbed
    } catch {
      return null
    }
  }, [])

  const handleCaptureScreenshot = useCallback(async () => {
    try {
      const file = await captureActiveTabScreenshot()
      setScreenshot(file)
      return file
    } catch {
      return null
    }
  }, [])

  const handleSummarizeActiveTab = useCallback(async () => {
    const grabbed = await handleGrabContext()
    if (!grabbed) {
      await chat.sendMessage('Summarize the key takeaways concisely in bullet points.')
      return
    }
    setContext(null)
    const label = grabbed.kind === 'youtube' ? 'YouTube transcript' : 'webpage'
    await chat.sendMessage(
      `Summarize the key takeaways from this ${label} (${grabbed.title}) concisely in bullet points:\n\n${grabbed.text}`,
    )
  }, [chat, handleGrabContext])

  const handleScreenshotExplain = useCallback(async () => {
    const shot = await handleCaptureScreenshot()
    if (!shot) {
      await handleSummarizeActiveTab()
      return
    }
    setScreenshot(null)
    await chat.sendMessage('Explain what is shown in this screenshot concisely.', shot)
  }, [chat, handleCaptureScreenshot, handleSummarizeActiveTab])

  const otherBots = useMemo(
    () => enabledBots.filter(({ botId: id }) => id !== activeBotId),
    [activeBotId, enabledBots],
  )
  const nextReadyBot = otherBots[0] ? { botId: otherBots[0].botId, name: otherBots[0].bot.name } : undefined

  const handleContinueIn = useCallback(
    (targetBotId: BotId) => {
      const prompt = buildHandoffPrompt(botInfo.name, chat.messages)
      if (!prompt) return
      setPendingHandoff({ targetBotId, prompt })
      setBotId(targetBotId)
      setTab('chat')
    },
    [botInfo.name, chat.messages, setBotId, setPendingHandoff],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod) return
      if (e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setShowPalette((prev) => !prev)
      } else if (e.shiftKey && e.key.toLowerCase() === 'o') {
        e.preventDefault()
        resetConversation()
      } else if (e.shiftKey && e.key.toLowerCase() === 'h' && nextReadyBot) {
        e.preventDefault()
        handleContinueIn(nextReadyBot.botId)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleContinueIn, nextReadyBot, resetConversation])

  const paletteCommands: CommandItem[] = useMemo(
    () => [
      ...enabledBots.map(({ botId: id, bot }) => ({
        id: `bot-${id}`,
        group: 'Model',
        label: bot.name,
        hint: id === activeBotId ? 'Active' : undefined,
        onSelect: () => {
          setBotId(id)
          setTab('chat')
        },
      })),
      { id: 'compare', group: 'View', label: 'Compare two models', onSelect: () => setTab('compare') },
      { id: 'bots', group: 'View', label: 'Open Bots Hub', onSelect: () => openMainApp('/bots') },
      { id: 'group', group: 'View', label: 'Group Chat (2–4 bots)', onSelect: () => setTab('group') },
      { id: 'new-chat', group: 'Action', label: 'New chat', hint: '⌘⇧O', onSelect: resetConversation },
      { id: 'page', group: 'Context', label: 'Attach @page text', onSelect: () => void handleGrabContext('page') },
      {
        id: 'yt',
        group: 'Context',
        label: 'Attach @youtube transcript',
        onSelect: () => void handleGrabContext('youtube'),
      },
      {
        id: 'shot',
        group: 'Context',
        label: 'Capture @screenshot',
        onSelect: () => void handleCaptureScreenshot(),
      },
      ...(nextReadyBot && chat.messages.length
        ? [
            {
              id: 'handoff',
              group: 'Action',
              label: `Continue in ${nextReadyBot.name}`,
              hint: '⌘⇧H',
              onSelect: () => handleContinueIn(nextReadyBot.botId),
            },
          ]
        : []),
      { id: 'export', group: 'Action', label: 'Export Markdown (.md)', onSelect: () => setShowShareDialog(true) },
      { id: 'settings', group: 'View', label: 'Open Settings', onSelect: () => openMainApp('/setting') },
      { id: 'diag', group: 'View', label: 'Open Diagnostics', onSelect: () => openMainApp('/diagnostics') },
    ],
    [
      activeBotId,
      chat.messages.length,
      enabledBots,
      handleCaptureScreenshot,
      handleContinueIn,
      handleGrabContext,
      nextReadyBot,
      openMainApp,
      resetConversation,
      setBotId,
    ],
  )

  return (
    <ConversationContext.Provider value={contextValue}>
      <div className="flex flex-col overflow-hidden bg-[#f9f9f7] dark:bg-[#161618] h-full w-full text-primary-text">
        {/* Zone A — Minimal 44px Top Bar */}
        <header className="h-[44px] shrink-0 px-2.5 border-b border-primary-border flex items-center justify-between gap-1.5 bg-white/70 dark:bg-black/20">
          <div className="flex items-center gap-1 min-w-0">
            <SwitchBotDropdown
              selectedBotId={activeBotId}
              onChange={(id) => {
                setBotId(id)
                setTab('chat')
              }}
              onOpenCompare={() => setTab('compare')}
              onOpenBotsHub={() => openMainApp('/bots')}
              onOpenGroupChat={() => setTab('group')}
              triggerNode={
                <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg bg-secondary hover:opacity-90 text-xs font-medium max-w-[170px]">
                  <img src={botInfo.avatar} alt="" className="w-3.5 h-3.5 rounded-sm object-contain shrink-0" />
                  <span className="truncate">{botInfo.name}</span>
                  <FiChevronDown size={13} className="opacity-65 shrink-0" />
                </span>
              }
            />
            {tab === 'compare' && (
              <button
                type="button"
                onClick={() => setTab('chat')}
                className="px-2 py-1 rounded-lg text-[11px] font-medium bg-primary-blue text-white shrink-0"
              >
                Compare ×
              </button>
            )}
            {tab === 'group' && (
              <button
                type="button"
                onClick={() => setTab('chat')}
                className="px-2 py-1 rounded-lg text-[11px] font-medium bg-primary-blue text-white shrink-0"
              >
                Group ×
              </button>
            )}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              aria-label="New chat"
              title="New chat (⌘⇧O)"
              onClick={resetConversation}
              className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
            >
              <FiPlusSquare size={15} />
            </button>
            <button
              type="button"
              aria-label="Open Full App"
              title="Open Full App"
              onClick={() => openMainApp(tab === 'compare' ? '/battle' : tab === 'group' ? '/group' : undefined)}
              className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
            >
              <FiMaximize2 size={14} />
            </button>
            <MenuDropDown
              onOpenHistory={() => setShowHistory(true)}
              onExportMarkdown={() => setShowShareDialog(true)}
              onOpenSettings={() => openMainApp('/setting')}
              onOpenDiagnostics={() => openMainApp('/diagnostics')}
            />
          </div>
        </header>

        {/* Just-in-time optional host permission strip */}
        {tab === 'chat' && needsPermission && permissionInfo && (
          <div className="mx-2.5 mt-2 px-3 py-2 rounded-xl border border-primary-border bg-secondary/70 flex items-center justify-between gap-2 text-[11px]">
            <div className="flex items-start gap-2 min-w-0">
              <FiShield size={13} className="shrink-0 mt-0.5 opacity-75" />
              <span className="text-primary-text leading-snug">{permissionInfo.note}</span>
            </div>
            <button
              type="button"
              className="shrink-0 px-2.5 py-1 rounded-lg bg-primary-blue text-white font-medium"
              onClick={() => {
                void requestHostPermission(permissionInfo.origin).then((ok) => {
                  if (ok) setNeedsPermission(false)
                })
              }}
            >
              Allow
            </button>
          </div>
        )}

        {tab === 'chat' ? (
          <>
            {/* Zone B — Calm Message Stream */}
            <ChatMessageList
              onClick={(prompt) => void chat.sendMessage(prompt)}
              avatar={botInfo.avatar}
              botId={activeBotId}
              messages={chat.messages}
              className="px-3"
              nextReadyBot={nextReadyBot}
              onContinueIn={handleContinueIn}
              onExportMarkdown={() => setShowShareDialog(true)}
              tabMeta={tabMeta}
              onSummarizeActiveTab={() => void handleSummarizeActiveTab()}
              onScreenshotExplain={() => void handleScreenshotExplain()}
              onOpenSlashPrompts={() => setSlashTriggerNonce((n) => n + 1)}
            />

            {/* Zone C — Context-Aware Composer */}
            <div className="px-2.5 pb-2.5 pt-1.5 shrink-0">
              <ChatMessageInput
                mode="compact"
                disabled={chat.generating}
                autoFocus={true}
                supportImageInput={chat.bot.supportsImageInput}
                onSubmit={onSubmit}
                context={context}
                onClearContext={() => setContext(null)}
                screenshot={screenshot}
                onClearScreenshot={() => setScreenshot(null)}
                onGrabContext={handleGrabContext}
                onCaptureScreenshot={handleCaptureScreenshot}
                slashTriggerNonce={slashTriggerNonce}
                actionButton={
                  chat.generating ? (
                    <Button text="Stop" color="flat" size="tiny" onClick={chat.stopGenerating} />
                  ) : (
                    <Button text="Send" color="primary" type="submit" size="tiny" />
                  )
                }
              />
            </div>
          </>
        ) : tab === 'compare' ? (
          <BattlePanel
            layout="narrow"
            onOpenFullArena={() => openMainApp('/battle')}
            onContinueWithWinner={(winnerBotId, prompt) => {
              setPendingHandoff({ targetBotId: winnerBotId, prompt })
              setBotId(winnerBotId)
              setTab('chat')
            }}
          />
        ) : (
          <GroupChatPanel
            layout="narrow"
            groupChat={groupChat}
            onOpenFullGroupChat={() => openMainApp('/group')}
            onContinueInSingleChat={(targetBotId, prompt) => {
              setPendingHandoff({ targetBotId, prompt })
              setBotId(targetBotId)
              setTab('chat')
            }}
          />
        )}

        {showShareDialog && (
          <ShareDialog
            open={true}
            onClose={() => setShowShareDialog(false)}
            botName={botInfo.name}
            messages={chat.messages}
          />
        )}
        {showHistory && <HistoryDialog botId={activeBotId} open={true} onClose={() => setShowHistory(false)} />}
        <CommandPalette open={showPalette} onClose={() => setShowPalette(false)} commands={paletteCommands} />
      </div>
    </ConversationContext.Provider>
  )
}

export default SidePanelPage
