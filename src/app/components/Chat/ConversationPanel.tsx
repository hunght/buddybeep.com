import { useNavigate } from '@tanstack/react-router'
import { motion } from 'framer-motion'
import { FC, ReactNode, useCallback, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import clearIcon from '~/assets/icons/clear.svg'
import shareIcon from '~/assets/icons/share.svg'
import { cx } from '~/utils'
import { CHATBOTS } from '~app/consts'
import { ConversationContext, ConversationContextValue } from '~app/context'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { getAllAgentsAtom } from '~app/state/agentAtom'
import { pendingHandoffAtom } from '~app/state/handoffAtom'
import { ChatMessageModel } from '~types'
import { buildHandoffPrompt } from '~utils/handoff'
import { capitalize } from 'lodash-es'
import { useAtomValue, useSetAtom } from 'jotai'
import { BotId, BotInstance } from '../../bots'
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
  const { t } = useTranslation()
  const navigate = useNavigate()
  const enabledBots = useEnabledBots()
  const setPendingHandoff = useSetAtom(pendingHandoffAtom)
  const botInfo = CHATBOTS[props.botId]
  const mode = props.mode || 'full'
  const marginClass = 'mx-5'
  const [showHistory, setShowHistory] = useState(false)
  const [showShareDialog, setShowShareDialog] = useState(false)
  const allAgents = useAtomValue(getAllAgentsAtom)
  const context: ConversationContextValue = useMemo(() => {
    return {
      reset: props.resetConversation,
    }
  }, [props.resetConversation])

  const onSubmit = useCallback(
    async (input: string, image?: File) => {
      props.onUserSendMessage(input as string, image)
    },
    [props],
  )

  const resetConversation = useCallback(() => {
    if (!props.generating) {
      props.resetConversation()
    }
  }, [props])

  const openShareDialog = useCallback(() => {
    setShowShareDialog(true)
  }, [])

  const otherBots = useMemo(
    () => enabledBots.filter(({ botId }) => botId !== props.botId),
    [enabledBots, props.botId],
  )
  const hasUsableMessages = props.messages.some((m) => !!m.text?.trim() && !m.error)
  const lastMessageHasError = Boolean(props.messages[props.messages.length - 1]?.error)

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

  let inputActionButton: ReactNode = null
  if (props.generating) {
    inputActionButton = (
      <Button text={t('Stop')} color="flat" size={mode === 'full' ? 'normal' : 'tiny'} onClick={props.stopGenerating} />
    )
  } else if (mode === 'full') {
    inputActionButton = (
      <div className="flex flex-row items-center gap-[10px] shrink-0">
        <Button text={t('Send')} color="primary" type="submit" />
      </div>
    )
  }
  const agent = allAgents[props.agentId ?? '']
  const agentIcon = agentIcons[props.agentId ?? '']
  const avatar = agent ? (agentIcon ?? agent.avatar ?? agent.name.slice(0, 2)) : botInfo.avatar

  return (
    <ConversationContext.Provider value={context}>
      <div className={cx('flex flex-col overflow-hidden bg-primary-background h-full rounded-2xl')}>
        <div
          className={cx(
            'border-b border-solid border-primary-border flex flex-row items-center justify-between gap-2 py-[10px]',
            marginClass,
          )}
        >
          {agent ? (
            <div className="flex flex-row items-center gap-1">
              <div>
                {agentIcon ? (
                  <div className="w-10 h-10 text-2xl text-center items-center justify-center bg-secondary flex rounded-full">
                    {agentIcon}
                  </div>
                ) : (
                  <div className="w-10 h-10 bg-secondary rounded-full flex justify-center items-center">
                    <span className="text-primary-text text-lg font-bold">{agent.name.slice(0, 2)}</span>
                  </div>
                )}
              </div>
              <span className="font-medium text-sm w-full">{agent.name + '-' + capitalize(botInfo.name)}</span>
            </div>
          ) : (
            <ChatbotName name={props.bot.name ?? ''} botId={props.botId} />
          )}
          <WebAccessCheckbox botId={props.botId} />
          <div className="flex flex-row items-center gap-3">
            {hasUsableMessages && !props.generating && otherBots.length > 0 && (
              <select
                aria-label="Continue in another model"
                defaultValue=""
                className="text-xs rounded-md bg-secondary text-primary-text border border-primary-border px-2 py-1 outline-none cursor-pointer"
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
            <Tooltip content={t('Export Markdown')}>
              <motion.img
                src={shareIcon}
                className="w-5 h-5 cursor-pointer"
                onClick={openShareDialog}
                whileHover={{ scale: 1.1 }}
              />
            </Tooltip>
            <Tooltip content={t('Clear conversation')}>
              <motion.img
                src={clearIcon}
                className={cx('w-5 h-5', props.generating ? 'cursor-not-allowed' : 'cursor-pointer')}
                onClick={resetConversation}
                whileHover={{ scale: 1.1 }}
              />
            </Tooltip>
          </div>
        </div>
        <ChatMessageList
          onClick={(prompt) => {
            props.onUserSendMessage(prompt)
          }}
          avatar={avatar}
          botId={props.botId}
          messages={props.messages}
          className={marginClass}
        />
        {lastMessageHasError && hasUsableMessages && !props.generating && otherBots.length > 0 && (
          <div className={cx('mt-2 flex items-center gap-2 flex-wrap text-xs text-primary-text', marginClass)}>
            <span className="opacity-75">Hit a limit or error? Continue in:</span>
            {otherBots.slice(0, 3).map(({ botId, bot }) => (
              <button
                key={botId}
                type="button"
                className="px-2 py-1 rounded-md bg-secondary hover:opacity-80 border border-primary-border"
                onClick={() => continueInBot(botId)}
              >
                {bot.name}
              </button>
            ))}
          </div>
        )}
        <div className={cx('mt-3 flex flex-col ', marginClass, mode === 'full' ? 'mb-3' : 'mb-[5px]')}>
          <div className={cx('flex flex-row items-center gap-[5px]', mode === 'full' ? 'mb-3' : 'mb-0')}>
            {mode === 'compact' && (
              <span className="font-medium text-xs text-light-text cursor-default">Send to {botInfo.name}</span>
            )}
            <hr className="grow border-primary-border" />
          </div>
          <ChatMessageInput
            mode={mode}
            disabled={props.generating}
            placeholder={mode === 'compact' ? '' : undefined}
            onSubmit={onSubmit}
            autoFocus={mode === 'full'}
            supportImageInput={mode === 'full' && props.bot.supportsImageInput}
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
