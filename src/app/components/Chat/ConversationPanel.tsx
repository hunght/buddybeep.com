import { useNavigate } from '@tanstack/react-router'
import { FC, ReactNode, useCallback, useEffect, useMemo, useState } from 'react'
import { FiClock, FiDownload, FiShield, FiTrash2 } from 'react-icons/fi'
import { useAtomValue, useSetAtom } from 'jotai'
import { capitalize } from 'lodash-es'
import { cx } from '~/utils'
import { buildHandoffPrompt } from '~utils/handoff'
import { BotId, BotInstance } from '../../bots'
import { CHATBOTS } from '~app/consts'
import { ConversationContext, ConversationContextValue } from '~app/context'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { hasHostPermission, PROVIDER_PERMISSION_INFO, requestHostPermission } from '~app/utils/permissions'
import { getAllAgentsAtom } from '~app/state/agentAtom'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { ChatMessageModel } from '~types'
import { agentIcons } from '../AgentIcons'
import Button from '../Button'
import HistoryDialog from '../History/Dialog'
import ShareDialog from '../Share/Dialog'
import Tooltip from '../Tooltip'
import ChatMessageInput from './ChatMessageInput'
import ChatMessageList from './ChatMessageList'
import ChatbotName from './ChatbotName'
import WebAccessCheckbox from './WebAccessCheckbox'

interface Props {
  botId: BotId
  agentId: string | null
  bot: BotInstance
  messages: ChatMessageModel[]
  onUserSendMessage: (input: string, image?: File) => void
  resetConversation: () => void
  generating: boolean
  stopGenerating: () => void
  mode?: 'full' | 'compact'
  onSwitchBot?: (botId: BotId) => void
}

const ConversationPanel: FC<Props> = (props) => {
  const navigate = useNavigate()
  const enabledBots = useEnabledBots()
  const setPendingHandoff = useSetAtom(pendingHandoffAtom)
  const botInfo = CHATBOTS[props.botId] ?? CHATBOTS.gemini
  const mode = props.mode || 'full'
  const [showHistory, setShowHistory] = useState(false)
  const [showShareDialog, setShowShareDialog] = useState(false)
  const [slashTriggerNonce, setSlashTriggerNonce] = useState(0)
  const [needsPermission, setNeedsPermission] = useState(false)
  const allAgents = useAtomValue(getAllAgentsAtom)
  const permissionInfo = PROVIDER_PERMISSION_INFO[props.botId]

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
  const context: ConversationContextValue = useMemo(() => ({ reset: props.resetConversation }), [props.resetConversation])

  const onSubmit = useCallback(
    async (input: string, image?: File) => {
      props.onUserSendMessage(input, image)
    },
    [props],
  )

  const resetConversation = useCallback(() => {
    if (!props.generating) {
      props.resetConversation()
    }
  }, [props])

  const otherBots = useMemo(
    () => enabledBots.filter(({ botId }) => botId !== props.botId),
    [enabledBots, props.botId],
  )
  const nextReadyBot = otherBots[0] ? { botId: otherBots[0].botId, name: otherBots[0].bot.name } : undefined
  const hasUsableMessages = props.messages.some((m) => !!m.text?.trim() && !m.error)

  const continueInBot = useCallback(
    (targetBotId: BotId) => {
      const prompt = buildHandoffPrompt(botInfo.name, props.messages)
      if (!prompt) return
      setPendingHandoff({ targetBotId, prompt })
      if (props.onSwitchBot) {
        props.onSwitchBot(targetBotId)
      } else {
        navigate({ to: '/chat/$botId', params: { botId: targetBotId } })
      }
    },
    [botInfo.name, navigate, props, setPendingHandoff],
  )

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey
      if (!mod || !e.shiftKey) return
      if (e.key.toLowerCase() === 'o') {
        e.preventDefault()
        resetConversation()
      } else if (e.key.toLowerCase() === 'h' && nextReadyBot && hasUsableMessages) {
        e.preventDefault()
        continueInBot(nextReadyBot.botId)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [continueInBot, hasUsableMessages, nextReadyBot, resetConversation])

  let inputActionButton: ReactNode = null
  if (props.generating) {
    inputActionButton = (
      <Button text="Stop" color="flat" size="small" onClick={props.stopGenerating} />
    )
  } else {
    inputActionButton = <Button text="Send" color="primary" type="submit" size="small" />
  }

  const agent = allAgents[props.agentId ?? '']
  const agentIcon = agentIcons[props.agentId ?? '']
  const avatar = agent ? (agentIcon ?? agent.avatar ?? agent.name.slice(0, 2)) : botInfo.avatar

  return (
    <ConversationContext.Provider value={context}>
      <div className="flex flex-col overflow-hidden bg-[#f9f9f7] dark:bg-[#1a1a1f] border border-black/5 dark:border-white/10 h-full rounded-2xl">
        <div className="border-b border-primary-border flex flex-row items-center justify-between gap-2 px-5 py-2.5 bg-white/70 dark:bg-black/20">
          <div className="flex items-center gap-2.5 min-w-0">
            {agent ? (
              <div className="flex flex-row items-center gap-2 min-w-0">
                <div className="w-7 h-7 bg-secondary rounded-full flex justify-center items-center shrink-0">
                  {agentIcon || <span className="text-primary-text text-xs font-bold">{agent.name.slice(0, 2)}</span>}
                </div>
                <span className="font-semibold text-sm truncate">{agent.name + ' · ' + capitalize(botInfo.name)}</span>
              </div>
            ) : (
              <ChatbotName name={props.bot.name ?? botInfo.name} botId={props.botId} />
            )}
            <WebAccessCheckbox botId={props.botId} />
          </div>

          <div className="flex flex-row items-center gap-1.5 shrink-0">
            {hasUsableMessages && !props.generating && otherBots.length > 0 && (
              <select
                aria-label="Continue in another model"
                defaultValue=""
                className="text-xs rounded-lg bg-secondary text-primary-text border border-primary-border px-2 py-1 outline-none cursor-pointer"
                onChange={(e) => {
                  const target = e.target.value as BotId
                  e.target.value = ''
                  if (target) continueInBot(target)
                }}
              >
                <option value="">Continue in…</option>
                {otherBots.map(({ botId, bot }) => (
                  <option key={botId} value={botId}>
                    {bot.name}
                  </option>
                ))}
              </select>
            )}
            <Tooltip content="Search history">
              <button
                type="button"
                aria-label="History"
                onClick={() => setShowHistory(true)}
                className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
              >
                <FiClock size={15} />
              </button>
            </Tooltip>
            <Tooltip content="Export Markdown (.md)">
              <button
                type="button"
                aria-label="Export Markdown"
                onClick={() => setShowShareDialog(true)}
                className="p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary"
              >
                <FiDownload size={15} />
              </button>
            </Tooltip>
            <Tooltip content="New chat (⌘⇧O)">
              <button
                type="button"
                aria-label="Clear conversation"
                onClick={resetConversation}
                disabled={props.generating}
                className={cx(
                  'p-1.5 rounded-lg text-secondary-text hover:text-primary-text hover:bg-secondary',
                  props.generating && 'opacity-40 cursor-not-allowed',
                )}
              >
                <FiTrash2 size={15} />
              </button>
            </Tooltip>
          </div>
        </div>

        {needsPermission && permissionInfo && (
          <div className="mx-5 mt-3 px-3.5 py-2 rounded-xl border border-primary-border bg-secondary/70 flex items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2 min-w-0">
              <FiShield size={13} className="shrink-0 mt-0.5 opacity-75" />
              <span className="text-primary-text leading-snug">{permissionInfo.note}</span>
            </div>
            <button
              type="button"
              className="shrink-0 px-2.5 py-1 rounded-lg bg-primary-blue text-white font-medium text-[11px]"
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

        <ChatMessageList
          onClick={(prompt) => props.onUserSendMessage(prompt)}
          avatar={avatar}
          botId={props.botId}
          messages={props.messages}
          className="px-6"
          nextReadyBot={nextReadyBot}
          onContinueIn={continueInBot}
          onExportMarkdown={() => setShowShareDialog(true)}
          onOpenSlashPrompts={() => setSlashTriggerNonce((n) => n + 1)}
        />

        <div className="px-5 pb-4 pt-2 max-w-4xl w-full mx-auto">
          <ChatMessageInput
            mode={mode}
            disabled={props.generating}
            onSubmit={onSubmit}
            autoFocus={mode === 'full'}
            supportImageInput={mode === 'full' && props.bot.supportsImageInput}
            slashTriggerNonce={slashTriggerNonce}
            actionButton={inputActionButton}
          />
        </div>
      </div>

      {showShareDialog && (
        <ShareDialog
          open={true}
          onClose={() => setShowShareDialog(false)}
          botName={botInfo.name}
          messages={props.messages}
        />
      )}
      {showHistory && <HistoryDialog botId={props.botId} open={true} onClose={() => setShowHistory(false)} />}
    </ConversationContext.Provider>
  )
}

export default ConversationPanel
