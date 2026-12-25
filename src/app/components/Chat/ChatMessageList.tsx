import { FC, useEffect, useRef } from 'react'
import { BotId } from '~app/bots'
import { ActiveTabMeta } from '~app/utils/tab-context'
import { ChatMessageModel } from '~types'
import { cx } from '~/utils'
import ChatMessageCard from './ChatMessageCard'
import { NoMessage } from './NoMessage'

interface Props {
  botId: BotId
  messages: ChatMessageModel[]
  className?: string
  avatar: string | null | React.ReactElement
  onClick: (prompt: string) => void
  nextReadyBot?: { botId: BotId; name: string }
  onContinueIn?: (botId: BotId) => void
  onExportMarkdown?: () => void
  tabMeta?: ActiveTabMeta | null
  onSummarizeActiveTab?: () => void
  onScreenshotExplain?: () => void
  onOpenSlashPrompts?: () => void
}

const ChatMessageList: FC<Props> = (props) => {
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const hasContext = props.messages.some((m) => !!m.text?.trim() && !m.error)

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [props.messages])

  return (
    <div className={cx('overflow-y-auto overflow-x-hidden flex-1 min-h-0', props.className)}>
      <div className="flex flex-col gap-3 min-h-full">
        {props.messages.map((message, index) => (
          <ChatMessageCard
            avatar={props.avatar}
            key={message.id}
            message={message}
            className={index === 0 ? 'mt-3' : undefined}
            nextReadyBot={props.nextReadyBot}
            onContinueIn={props.onContinueIn}
            onExportMarkdown={props.onExportMarkdown}
            hasContext={hasContext}
          />
        ))}
        {props.messages.length === 0 && (
          <NoMessage
            tabMeta={props.tabMeta}
            onSummarizeActiveTab={props.onSummarizeActiveTab}
            onScreenshotExplain={props.onScreenshotExplain}
            onOpenSlashPrompts={props.onOpenSlashPrompts}
            onClick={props.onClick}
          />
        )}
        <div ref={messagesEndRef} />
      </div>
    </div>
  )
}

export default ChatMessageList
