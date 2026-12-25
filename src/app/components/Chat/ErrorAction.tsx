import { FC, useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { BotId } from '~app/bots'
import { ConversationContext } from '~app/context'
import { ChatError, ErrorCode } from '~utils/errors'
import Button, { Props as ButtonProps } from '../Button'

const ActionButton: FC<ButtonProps> = (props) => {
  return <Button {...props} size="small" className="font-medium" color="primary" />
}

interface ErrorActionProps {
  error: ChatError
  nextReadyBot?: { botId: BotId; name: string }
  onContinueIn?: (botId: BotId) => void
  hasContext?: boolean
}

const ErrorAction: FC<ErrorActionProps> = ({ error, nextReadyBot, onContinueIn, hasContext }) => {
  const conversation = useContext(ConversationContext)
  const { t } = useTranslation()

  const isLimitOrUnavailable =
    error.code === ErrorCode.CONVERSATION_LIMIT ||
    error.code === ErrorCode.CHATGPT_INSUFFICIENT_QUOTA ||
    error.code === ErrorCode.CLAUDE_TAB_UNAVAILABLE ||
    error.code === ErrorCode.CHATGPT_TAB_UNAVAILABLE ||
    error.code === ErrorCode.GEMINI_TAB_UNAVAILABLE ||
    error.code === ErrorCode.GROK_UNAVAILABLE ||
    /usage credits|hit your .*limit|rate limit|quota/i.test(error.message)

  const chatSite: Partial<Record<ErrorCode, [string, string]>> = {
    [ErrorCode.GROK_UNAVAILABLE]: ['https://grok.com/', 'Open Grok'],
    [ErrorCode.CLAUDE_TAB_UNAVAILABLE]: ['https://claude.ai/new', 'Open Claude'],
    [ErrorCode.CHATGPT_TAB_UNAVAILABLE]: ['https://chatgpt.com/', 'Open ChatGPT'],
    [ErrorCode.GEMINI_TAB_UNAVAILABLE]: ['https://gemini.google.com/app', 'Open Gemini'],
    [ErrorCode.CLAUDE_WEB_UNAUTHORIZED]: ['https://claude.ai', 'Open Claude'],
    [ErrorCode.BARD_UNAUTHORIZED]: ['https://gemini.google.com/app', 'Open Gemini'],
    [ErrorCode.BARD_EMPTY_RESPONSE]: ['https://gemini.google.com/app', 'Open Gemini'],
  }
  const site = chatSite[error.code]

  return (
    <div className="flex flex-wrap items-center gap-2">
      {nextReadyBot && onContinueIn && (isLimitOrUnavailable || hasContext) && (
        <ActionButton
          text={`Continue in ${nextReadyBot.name}`}
          onClick={() => onContinueIn(nextReadyBot.botId)}
        />
      )}
      {site && (
        <a href={site[0]} target="_blank" rel="noopener noreferrer">
          <Button text={t(site[1])} size="small" color="flat" />
        </a>
      )}
      {error.code === ErrorCode.CONVERSATION_LIMIT && (
        <Button text="New chat" size="small" color="flat" onClick={() => conversation?.reset()} />
      )}
      {error.code === ErrorCode.CHATGPT_INSUFFICIENT_QUOTA && (
        <a
          href="https://platform.openai.com/account/billing/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs underline text-secondary-text"
        >
          OpenAI billing
        </a>
      )}
      {(error.code === ErrorCode.NETWORK_ERROR ||
        (error.code === ErrorCode.UNKOWN_ERROR && error.message.includes('Failed to fetch'))) && (
        <span className="text-xs text-secondary-text">{t('Please check your network connection')}</span>
      )}
    </div>
  )
}

export default ErrorAction
