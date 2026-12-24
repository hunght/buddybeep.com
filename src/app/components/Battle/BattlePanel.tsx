import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BotId } from '~app/bots'
import Button from '~app/components/Button'
import ChatMessageInput from '~app/components/Chat/ChatMessageInput'
import { PrimaryButton } from '~app/components/PrimaryButton'
import { CHATBOTS } from '~app/consts'
import { useChat } from '~app/hooks/use-chat'
import { useEnabledBots } from '~app/hooks/use-enabled-bots'
import { grabActiveTabContext, GrabbedTabContext } from '~app/utils/tab-context'
import BattleResponseCard from './BattleResponseCard'

function BattlePanel() {
  const { t } = useTranslation()
  const enabledBots = useEnabledBots()
  const availableBots = enabledBots.length
    ? enabledBots
    : (Object.keys(CHATBOTS) as BotId[]).map((botId) => ({ botId, bot: CHATBOTS[botId] }))

  const [leftBotId, setLeftBotId] = useState<BotId>('gemini')
  const [rightBotId, setRightBotId] = useState<BotId>('claudeWeb')

  useEffect(() => {
    if (!enabledBots.length) return
    const ids = enabledBots.map((b) => b.botId)
    if (!ids.includes(leftBotId)) {
      setLeftBotId(ids[0])
    }
    if (!ids.includes(rightBotId) || (ids.length >= 2 && rightBotId === leftBotId)) {
      setRightBotId(ids.find((id) => id !== leftBotId) ?? ids[0])
    }
  }, [enabledBots, leftBotId, rightBotId])

  const leftChat = useChat(leftBotId, null)
  const rightChat = useChat(rightBotId, null)

  const [winner, setWinner] = useState<'left' | 'right' | null>(null)
  const [battleStarted, setBattleStarted] = useState(false)
  const [grabbingPage, setGrabbingPage] = useState(false)
  const [context, setContext] = useState<GrabbedTabContext | null>(null)

  const generating = leftChat.generating || rightChat.generating

  const onSubmit = useCallback(
    (input: string) => {
      const prompt = context
        ? `Context from ${context.kind === 'youtube' ? 'YouTube transcript' : 'webpage'} (${context.title}):\n\n${context.text}\n\n---\n\n${input}`
        : input
      setWinner(null)
      setBattleStarted(true)
      setContext(null)
      leftChat.sendMessage(prompt)
      rightChat.sendMessage(prompt)
    },
    [context, leftChat, rightChat],
  )

  const resetBattle = useCallback(() => {
    leftChat.resetConversation()
    rightChat.resetConversation()
    setWinner(null)
    setBattleStarted(false)
    setContext(null)
  }, [leftChat, rightChat])

  const grabPageContent = useCallback(async () => {
    setGrabbingPage(true)
    try {
      const grabbed = await grabActiveTabContext()
      if (grabbed) {
        setContext(grabbed)
      }
    } catch (err) {
      console.error('Failed to grab page content:', err)
    } finally {
      setGrabbingPage(false)
    }
  }, [])

  const lastLeftMessage = leftChat.messages.filter((m) => m.author !== 'user').pop()
  const lastRightMessage = rightChat.messages.filter((m) => m.author !== 'user').pop()

  return (
    <div className="flex flex-col flex-1 overflow-hidden mx-3 my-3 gap-3">
      {/* Model selectors */}
      <div className="flex items-center gap-2 text-xs">
        <select
          aria-label="Left model"
          className="flex-1 rounded-md bg-secondary text-primary-text border border-primary-border px-2 py-1 outline-none"
          value={leftBotId}
          disabled={generating}
          onChange={(e) => {
            const next = e.target.value as BotId
            setLeftBotId(next)
            setWinner(null)
          }}
        >
          {availableBots.map(({ botId, bot }) => (
            <option key={botId} value={botId}>
              {bot.name}
            </option>
          ))}
        </select>
        <span className="font-bold text-secondary-text">vs</span>
        <select
          aria-label="Right model"
          className="flex-1 rounded-md bg-secondary text-primary-text border border-primary-border px-2 py-1 outline-none"
          value={rightBotId}
          disabled={generating}
          onChange={(e) => {
            const next = e.target.value as BotId
            setRightBotId(next)
            setWinner(null)
          }}
        >
          {availableBots.map(({ botId, bot }) => (
            <option key={botId} value={botId}>
              {bot.name}
            </option>
          ))}
        </select>
      </div>

      {/* Battle area */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-3">
        {battleStarted ? (
          <>
            <BattleResponseCard
              botId={leftBotId}
              responseText={lastLeftMessage?.text ?? lastLeftMessage?.error?.message ?? null}
              generating={leftChat.generating}
              isWinner={winner === 'left'}
              hasVoted={winner !== null}
              onVote={() => setWinner('left')}
            />

            <div className="flex items-center justify-center gap-2 py-1 select-none">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-purple-300 to-transparent" />
              <span className="text-lg font-bold text-secondary-text tracking-wider animate-pulse">VS</span>
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-blue-300 to-transparent" />
            </div>

            <BattleResponseCard
              botId={rightBotId}
              responseText={lastRightMessage?.text ?? lastRightMessage?.error?.message ?? null}
              generating={rightChat.generating}
              isWinner={winner === 'right'}
              hasVoted={winner !== null}
              onVote={() => setWinner('right')}
            />
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center gap-3 text-secondary-text">
            <span className="text-3xl">&#x2694;&#xFE0F;</span>
            <span className="text-sm font-medium">AI Compare Arena</span>
            <span className="text-xs text-center">
              Pick any two enabled models above.
              <br />
              Send one prompt to compare replies side-by-side.
            </span>
          </div>
        )}
      </div>

      {/* Bottom controls */}
      <div className="flex flex-col gap-3">
        <hr className="grow border-primary-border" />

        {context && (
          <div className="flex items-center justify-between gap-2 text-xs text-green-700 bg-green-50 dark:bg-green-900/20 dark:text-green-400 rounded-lg px-3 py-1.5">
            <span className="truncate">
              {context.kind === 'youtube' ? 'YT transcript' : 'Page'}: {context.title} ({context.text.length} chars)
            </span>
            <button type="button" className="font-bold opacity-70 hover:opacity-100" onClick={() => setContext(null)}>
              ×
            </button>
          </div>
        )}

        <div className="flex gap-2">
          <PrimaryButton
            title={grabbingPage ? 'Grabbing...' : 'Grab Page / YT'}
            onClick={grabPageContent}
            disabled={grabbingPage}
          />
          {battleStarted && <PrimaryButton title="New Battle" onClick={resetBattle} disabled={generating} />}
        </div>

        <ChatMessageInput
          mode="compact"
          disabled={generating}
          autoFocus={true}
          placeholder="Enter a compare prompt..."
          onSubmit={onSubmit}
          actionButton={
            generating ? (
              <Button
                text={t('Stop')}
                color="flat"
                size="small"
                onClick={() => {
                  leftChat.stopGenerating()
                  rightChat.stopGenerating()
                }}
              />
            ) : (
              <Button text="Compare!" color="primary" type="submit" size="normal" className="text-lg" />
            )
          }
        />
      </div>
    </div>
  )
}

export default BattlePanel
